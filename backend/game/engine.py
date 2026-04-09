"""
Midnight Golf – game engine.
Pure game logic; no framework dependencies.

Card positions in each player's 2×2 hand:
    [2] [3]  ← far row  (initially unknown to player)
    [0] [1]  ← near row (initially peeked by player at game start)
"""
from __future__ import annotations

import random
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional


# ── Card definitions ──────────────────────────────────────────────────────────

# Rank order: King first so index 0-3 → Kings (value 0), 4-7 → Aces (value 1), etc.
RANKS = ["K", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q"]
SUITS = ["♠", "♥", "♦", "♣"]
VALUES: Dict[str, int] = {
    "K": 0, "A": 1, "2": 2, "3": 3, "4": 4,
    "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
    "10": 10, "J": 10, "Q": 10,
}
RED_SUITS = {"♥", "♦"}


@dataclass(frozen=True)
class Card:
    id: int
    rank: str
    suit: str
    value: int
    is_red: bool

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "rank": self.rank,
            "suit": self.suit,
            "value": self.value,
            "is_red": self.is_red,
        }


def _build_deck() -> List[Card]:
    cards = []
    card_id = 0
    for rank in RANKS:
        for suit in SUITS:
            cards.append(Card(
                id=card_id,
                rank=rank,
                suit=suit,
                value=VALUES[rank],
                is_red=suit in RED_SUITS,
            ))
            card_id += 1
    return cards


# ── Game phases ───────────────────────────────────────────────────────────────

class Phase(str, Enum):
    LOBBY     = "lobby"
    PEEK      = "peek"       # human privately views their near cards (positions 0, 1)
    CHOOSE    = "choose"     # active player: tap / draw_up / draw_down
    DREW_DOWN = "drew_down"  # drew from face-down pile: replace one card OR discard
    DREW_UP   = "drew_up"    # drew the face-up card: must replace one card
    GAME_OVER = "game_over"


# ── Player ────────────────────────────────────────────────────────────────────

@dataclass
class Player:
    idx: int
    name: str
    is_human: bool
    strategy: str  # "human" | "softmax" | "greedy" | "conservative" | "aggressive"
    hand: List[Card] = field(default_factory=list)             # exactly 4 cards; index = position
    known_to_self: List[bool] = field(default_factory=lambda: [False] * 4)

    def score(self) -> int:
        return sum(c.value for c in self.hand)

    def known_hand_sum(self) -> int:
        return sum(c.value for i, c in enumerate(self.hand) if self.known_to_self[i])

    def known_hand_max(self) -> int:
        vals = [c.value for i, c in enumerate(self.hand) if self.known_to_self[i]]
        return max(vals) if vals else 0

    def known_hand_max_pos(self) -> int:
        """Position index of the highest-value card the player knows."""
        best_pos, best_val = 0, -1
        for i, c in enumerate(self.hand):
            if self.known_to_self[i] and c.value > best_val:
                best_val = c.value
                best_pos = i
        return best_pos

    def unknown_count(self) -> int:
        return sum(1 for k in self.known_to_self if not k)

    def unknown_positions(self) -> List[int]:
        return [i for i, k in enumerate(self.known_to_self) if not k]


# ── Game state ────────────────────────────────────────────────────────────────

@dataclass
class GameState:
    game_id: str
    n_players: int
    players: List[Player]
    deck_down: List[Card]        # index 0 = top of face-down draw pile
    deck_up: List[Card]          # index -1 = top (the visible card); grows as cards are discarded
    drawn_card: Optional[Card]
    current_player_idx: int
    phase: Phase
    tapper_idx: Optional[int]    # set when a player taps to signal final round
    game_over: bool
    scores: Optional[Dict[int, int]]

    @property
    def current_player(self) -> Player:
        return self.players[self.current_player_idx]

    @property
    def deck_up_top(self) -> Optional[Card]:
        return self.deck_up[-1] if self.deck_up else None


# ── Initialization ────────────────────────────────────────────────────────────

def init_game(n_players: int, strategies: List[str]) -> GameState:
    """Shuffle and deal; return ready-to-play game state."""
    if not (2 <= n_players <= 5):
        raise ValueError("n_players must be between 2 and 5")

    deck = _build_deck()
    random.shuffle(deck)

    players: List[Player] = []
    # Index 0 is always the human player.
    players.append(Player(idx=0, name="You", is_human=True, strategy="human"))
    for i in range(1, n_players):
        strat = strategies[i - 1] if (i - 1) < len(strategies) else "softmax"
        players.append(Player(idx=i, name=f"Player {i + 1}", is_human=False, strategy=strat))

    # Deal 4 cards per player.
    ptr = 0
    for p in players:
        p.hand = list(deck[ptr: ptr + 4])
        # All players know their near cards (positions 0, 1) from the start.
        # For the human, the frontend shows them during the PEEK phase then
        # hides them again — the player must memorise what they saw.
        p.known_to_self = [True, True, False, False]
        ptr += 4

    # First remaining card starts the face-up discard pile.
    face_up_card = deck[ptr]
    face_down = list(deck[ptr + 1:])

    starting_player_idx = random.randint(0, n_players - 1)

    return GameState(
        game_id=str(uuid.uuid4()),
        n_players=n_players,
        players=players,
        deck_down=face_down,
        deck_up=[face_up_card],
        drawn_card=None,
        current_player_idx=starting_player_idx,
        phase=Phase.PEEK,   # human must peek before play begins
        tapper_idx=None,
        game_over=False,
        scores=None,
    )


# ── Internal helpers ──────────────────────────────────────────────────────────

class ActionError(ValueError):
    """Raised when an illegal action is attempted."""


def _end_game(gs: GameState) -> None:
    gs.phase = Phase.GAME_OVER
    gs.game_over = True
    gs.drawn_card = None
    gs.scores = {p.idx: p.score() for p in gs.players}


def _advance_turn(gs: GameState) -> None:
    """
    Move to the next player's CHOOSE phase.
    Handles the tap end-condition and deck exhaustion.
    """
    gs.drawn_card = None
    next_idx = (gs.current_player_idx + 1) % gs.n_players

    # If we've come back around to the tapper, the final round is over.
    if gs.tapper_idx is not None and next_idx == gs.tapper_idx:
        _end_game(gs)
        return

    gs.current_player_idx = next_idx

    # End game if face-down deck is exhausted before the next player draws.
    if not gs.deck_down:
        _end_game(gs)
        return

    gs.phase = Phase.CHOOSE


# ── Public action functions ───────────────────────────────────────────────────

def action_peek_done(gs: GameState) -> None:
    """Human signals they have finished memorizing their near cards."""
    if gs.phase != Phase.PEEK:
        raise ActionError("Not in PEEK phase")
    human = gs.players[0]
    human.known_to_self[0] = True
    human.known_to_self[1] = True
    gs.phase = Phase.CHOOSE


def action_tap(gs: GameState) -> None:
    """
    Current player taps the table instead of drawing.
    Triggers the final round: every other player gets one more turn,
    then the game ends when action would return to the tapper.
    """
    if gs.phase != Phase.CHOOSE:
        raise ActionError("Can only tap during CHOOSE phase")
    if gs.tapper_idx is not None:
        raise ActionError("A player has already tapped")
    gs.tapper_idx = gs.current_player_idx
    _advance_turn(gs)


def action_draw_up(gs: GameState) -> None:
    """Draw the top card from the face-up discard pile. Player MUST replace a card."""
    if gs.phase != Phase.CHOOSE:
        raise ActionError("Can only draw during CHOOSE phase")
    if not gs.deck_up:
        raise ActionError("Discard pile is empty")
    gs.drawn_card = gs.deck_up.pop()
    gs.phase = Phase.DREW_UP


def action_draw_down(gs: GameState) -> None:
    """Draw the top card from the face-down pile. Player may replace or discard."""
    if gs.phase != Phase.CHOOSE:
        raise ActionError("Can only draw during CHOOSE phase")
    if not gs.deck_down:
        _end_game(gs)
        return
    gs.drawn_card = gs.deck_down.pop(0)
    gs.phase = Phase.DREW_DOWN


def action_replace(gs: GameState, position: int) -> None:
    """
    Replace the card at `position` in the current player's hand with the drawn card.
    The old card is discarded face-up.
    """
    if gs.phase not in (Phase.DREW_DOWN, Phase.DREW_UP):
        raise ActionError("Not in a replace phase")
    if position not in range(4):
        raise ActionError("Position must be 0–3")
    if gs.drawn_card is None:
        raise ActionError("No drawn card")

    player = gs.current_player
    old_card = player.hand[position]

    player.hand[position] = gs.drawn_card
    player.known_to_self[position] = True   # player now knows what is at this position

    gs.deck_up.append(old_card)             # old card goes to top of discard pile
    _advance_turn(gs)


def action_discard(gs: GameState) -> None:
    """
    Discard the drawn card without replacing anything.
    Only valid after drawing from the face-down pile.
    """
    if gs.phase != Phase.DREW_DOWN:
        raise ActionError("Can only discard when in DREW_DOWN phase (face-down draw)")
    if gs.drawn_card is None:
        raise ActionError("No drawn card")
    gs.deck_up.append(gs.drawn_card)
    gs.drawn_card = None
    _advance_turn(gs)


# ── State serialization (human-perspective view) ──────────────────────────────

def serialize_for_human(gs: GameState) -> dict:
    """
    Build a JSON-serializable view of game state.

    Information policy:
      - Human player: sees cards at positions where known_to_self is True.
      - Opponent hands: fully hidden during play; fully revealed at game_over.
      - drawn_card: only sent to client when it is the human's active drawn card.
    """
    players_out = []
    for p in gs.players:
        hand_out = []
        for pos, card in enumerate(p.hand):
            if p.is_human:
                known = p.known_to_self[pos]
                hand_out.append({
                    "pos": pos,
                    "known_to_self": known,
                    # Reveal all human cards at game_over so the full hand is shown.
                    "card": card.to_dict() if (known or gs.game_over) else None,
                })
            else:
                reveal = gs.game_over
                hand_out.append({
                    "pos": pos,
                    "known_to_self": reveal,
                    "card": card.to_dict() if reveal else None,
                })

        players_out.append({
            "idx": p.idx,
            "name": p.name,
            "is_human": p.is_human,
            "hand": hand_out,
            "score": p.score() if gs.game_over else None,
        })

    human_has_drawn = (
        gs.drawn_card is not None
        and gs.current_player.is_human
    )

    return {
        "game_id": gs.game_id,
        "phase": gs.phase.value,
        "current_player_idx": gs.current_player_idx,
        "players": players_out,
        "deck_down_count": len(gs.deck_down),
        "deck_up_top": gs.deck_up_top.to_dict() if gs.deck_up_top else None,
        "drawn_card": gs.drawn_card.to_dict() if human_has_drawn else None,
        "tapper_idx": gs.tapper_idx,
        "game_over": gs.game_over,
        "scores": gs.scores,
        "your_player_idx": 0,
    }
