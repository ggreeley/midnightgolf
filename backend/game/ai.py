"""
Midnight Golf – AI strategy.

Ported and extended from the original simulation (basehelp.py).

Four named strategies control the softmax temperature (beta) and tap threshold:
  conservative  – low beta (explores more), taps early
  softmax       – default beta=1, moderate threshold
  greedy        – always picks the highest Q-value action deterministically
  aggressive    – high beta, holds out for a very low hand before tapping
"""
from __future__ import annotations

import random
from typing import List, Tuple

import numpy as np

from .engine import (
    ActionError,
    GameState,
    Phase,
    Player,
    action_discard,
    action_draw_down,
    action_draw_up,
    action_replace,
    action_tap,
)


# ── Q-value computation (faithful port of basehelp.py) ───────────────────────

def _q_choose(
    know_sum: int,
    know_max: int,
    unknow_len: int,
    unknow_mean: float,
    face_up_val: int,
) -> Tuple[float, float]:
    """
    Returns (q_draw_up, q_draw_down).  Higher Q = more preferred.

    The Q for each option is the negative expected hand value after the best
    possible placement of the incoming card (mirror of basehelp.compute_q).
    """
    # ── draw face-up ──────────────────────────────────────────────────────────
    # Option A: replace the highest known card
    ev_rk_up = know_sum - know_max + (unknow_len * unknow_mean) + face_up_val
    q_up_candidates = [-ev_rk_up]

    # Option B: replace an unknown card (only if unknowns exist)
    if unknow_len > 0:
        ev_ru_up = know_sum + ((unknow_len - 1) * unknow_mean) + face_up_val
        q_up_candidates.append(-ev_ru_up)

    q_up = max(q_up_candidates)

    # ── draw face-down ────────────────────────────────────────────────────────
    # Expected value of face-down card is the population mean of unseen cards.
    ev_rk_down = know_sum - know_max + (unknow_len * unknow_mean) + unknow_mean
    q_down_candidates = [-ev_rk_down]

    if unknow_len > 0:
        ev_ru_down = know_sum + ((unknow_len - 1) * unknow_mean) + unknow_mean
        q_down_candidates.append(-ev_ru_down)

    q_down = max(q_down_candidates)

    return q_up, q_down


def _q_replace_discard(
    know_sum: int,
    know_max: int,
    unknow_len: int,
    unknow_mean: float,
    drawn_val: int,
) -> Tuple[float, float]:
    """
    Returns (q_replace, q_discard).

    q_discard is the negative expected value of the hand as-is (status quo).
    """
    ev_rk = know_sum - know_max + (unknow_len * unknow_mean) + drawn_val
    q_replace_candidates = [-ev_rk]

    if unknow_len > 0:
        ev_ru = know_sum + ((unknow_len - 1) * unknow_mean) + drawn_val
        q_replace_candidates.append(-ev_ru)

    q_replace = max(q_replace_candidates)
    q_discard = -(know_sum + unknow_len * unknow_mean)   # expected status-quo hand value

    return q_replace, q_discard


# ── Policy application ────────────────────────────────────────────────────────

def _softmax(q_vals: List[float], beta: float) -> List[float]:
    arr = np.array(q_vals, dtype=float) * beta
    arr -= arr.max()                        # numerical stability
    exp_arr = np.exp(arr)
    return (exp_arr / exp_arr.sum()).tolist()


def _greedy(q_vals: List[float]) -> List[float]:
    probs = [0.0] * len(q_vals)
    probs[int(np.argmax(q_vals))] = 1.0
    return probs


def _sample(choices: list, probs: List[float]):
    return random.choices(choices, weights=probs, k=1)[0]


# ── Position selection ────────────────────────────────────────────────────────

def _choose_replace_position(player: Player, drawn_val: int, unknow_mean: float) -> int:
    """
    Decide which hand position to replace with the drawn card.

    Priority:
      1. Replace the highest-value known card, if drawn card is strictly better.
      2. Replace an unknown card if drawn value is below the unknown mean.
      3. Fallback: replace the highest-value known card regardless.
      4. If all cards are unknown: pick one at random.
    """
    known = [(i, player.hand[i].value) for i in range(4) if player.known_to_self[i]]
    unknown = player.unknown_positions()

    if known:
        worst_pos, worst_val = max(known, key=lambda x: x[1])
        if drawn_val < worst_val:
            return worst_pos            # drawn card improves worst known position

        # Known cards are already at or below the drawn value.
        # Replacing an unknown is worthwhile if drawn < expected unknown.
        if unknown and drawn_val < unknow_mean:
            return random.choice(unknown)

        return worst_pos                # fallback: replace worst known anyway

    # All 4 positions unknown.
    return random.choice(unknown) if unknown else 0


# ── Tap decision ──────────────────────────────────────────────────────────────

# Expected-value threshold below which the AI considers tapping.
# AI will only tap if it knows all 4 of its cards (no unknowns).
_TAP_THRESHOLDS = {
    "conservative": 10,
    "softmax":      14,
    "greedy":       14,
    "aggressive":   20,
}

_BETAS = {
    "conservative": 0.5,
    "softmax":      1.0,
    "greedy":       None,   # None → use greedy (argmax)
    "aggressive":   2.5,
}


def _should_tap(player: Player, tapper_already_set: bool) -> bool:
    if tapper_already_set:
        return False
    if player.unknown_count() > 0:
        return False            # never tap when you still have unknowns
    threshold = _TAP_THRESHOLDS.get(player.strategy, 14)
    return player.known_hand_sum() <= threshold


# ── Main AI turn executor ─────────────────────────────────────────────────────

def run_ai_turn(gs: GameState) -> None:
    """
    Execute a complete AI turn in-place, advancing game state through all
    sub-phases (CHOOSE → DREW_DOWN/DREW_UP → next player's CHOOSE).

    Preconditions: current player is not human, phase is CHOOSE.
    """
    player = gs.current_player
    assert not player.is_human, "run_ai_turn called on human player"
    assert gs.phase == Phase.CHOOSE, f"Expected CHOOSE, got {gs.phase}"

    # Estimate mean value of unseen cards from the remaining face-down deck.
    unknow_mean = float(np.mean([c.value for c in gs.deck_down])) if gs.deck_down else 5.0
    face_up_val = gs.deck_up_top.value if gs.deck_up_top else 5

    # ── Tap? ──────────────────────────────────────────────────────────────────
    if _should_tap(player, tapper_already_set=(gs.tapper_idx is not None)):
        action_tap(gs)
        return

    # ── Choose draw pile ──────────────────────────────────────────────────────
    q_up, q_down = _q_choose(
        know_sum=player.known_hand_sum(),
        know_max=player.known_hand_max(),
        unknow_len=player.unknown_count(),
        unknow_mean=unknow_mean,
        face_up_val=face_up_val,
    )

    beta = _BETAS.get(player.strategy, 1.0)
    probs_choose = _greedy([q_up, q_down]) if beta is None else _softmax([q_up, q_down], beta)
    pile_choice = _sample(["up", "down"], probs_choose)

    if pile_choice == "up":
        action_draw_up(gs)
        # DREW_UP: must replace — pick the best position.
        pos = _choose_replace_position(player, gs.drawn_card.value, unknow_mean)  # type: ignore[union-attr]
        action_replace(gs, pos)

    else:
        action_draw_down(gs)
        if gs.phase == Phase.GAME_OVER:
            return      # deck was exhausted mid-draw

        # DREW_DOWN: replace or discard.
        drawn_val = gs.drawn_card.value  # type: ignore[union-attr]
        q_replace, q_discard = _q_replace_discard(
            know_sum=player.known_hand_sum(),
            know_max=player.known_hand_max(),
            unknow_len=player.unknown_count(),
            unknow_mean=unknow_mean,
            drawn_val=drawn_val,
        )

        probs_rd = _greedy([q_replace, q_discard]) if beta is None else _softmax([q_replace, q_discard], beta)
        rd_choice = _sample(["replace", "discard"], probs_rd)

        if rd_choice == "replace":
            pos = _choose_replace_position(player, drawn_val, unknow_mean)
            action_replace(gs, pos)
        else:
            action_discard(gs)
