"""
Midnight Golf – FastAPI WebSocket server.

WebSocket endpoint: ws://localhost:8000/ws

Client → Server messages
────────────────────────
{ "type": "start_game", "n_players": 2–5, "strategies": ["softmax", ...] }
{ "type": "action", "action": "peek_done" }
{ "type": "action", "action": "tap" }
{ "type": "action", "action": "draw_up" }
{ "type": "action", "action": "draw_down" }
{ "type": "action", "action": "replace", "position": 0–3 }
{ "type": "action", "action": "discard" }

Server → Client messages
────────────────────────
{ "type": "game_state", "state": { ... } }
{ "type": "error",      "message": "..." }
"""

from __future__ import annotations

import asyncio
import logging
import os
import random
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

API_KEY = os.getenv("API_KEY", "")
CORS_ORIGIN = os.getenv("CORS_ORIGIN", "http://localhost:5173")

from game.ai import run_ai_turn
from game.engine import (
    ActionError,
    GameState,
    Phase,
    action_discard,
    action_draw_down,
    action_draw_up,
    action_peek_done,
    action_replace,
    action_tap,
    init_game,
    serialize_for_human,
)

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")
log = logging.getLogger("midnight-golf")

app = FastAPI(title="Midnight Golf")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[CORS_ORIGIN, "http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# AI turn timing: uniform jitter in [MIN, MAX] seconds to feel human-like.
AI_DELAY_MIN = 1.4
AI_DELAY_MAX = 3.6


# ── Helpers ───────────────────────────────────────────────────────────────────


async def _send_state(ws: WebSocket, gs: GameState) -> None:
    await ws.send_json({"type": "game_state", "state": serialize_for_human(gs)})


async def _send_error(ws: WebSocket, msg: str) -> None:
    await ws.send_json({"type": "error", "message": msg})


async def _run_ai_turns(ws: WebSocket, gs: GameState) -> None:
    """
    Automatically process AI turns until it is the human player's turn
    (or the game ends). Sends a state update after each AI turn so the
    client can animate what the AI is doing.
    """
    while (
        not gs.game_over and gs.phase == Phase.CHOOSE and not gs.current_player.is_human
    ):
        await asyncio.sleep(random.uniform(AI_DELAY_MIN, AI_DELAY_MAX))
        run_ai_turn(gs)
        await _send_state(ws, gs)


# ── WebSocket handler ─────────────────────────────────────────────────────────


@app.websocket("/ws")
async def game_ws(websocket: WebSocket) -> None:
    if API_KEY:
        key = websocket.query_params.get("key", "")
        if key != API_KEY:
            await websocket.close(code=4001)
            return

    await websocket.accept()
    gs: Optional[GameState] = None
    log.info("Client connected")

    try:
        while True:
            data: dict = await websocket.receive_json()
            msg_type: str = data.get("type", "")

            # ── start_game ────────────────────────────────────────────────────
            if msg_type == "start_game":
                n_players = int(data.get("n_players", 2))
                strategies: list = data.get("strategies", [])
                try:
                    gs = init_game(n_players, strategies)
                except ValueError as e:
                    await _send_error(websocket, str(e))
                    continue

                log.info(
                    "Game started: %d players, strategies=%s", n_players, strategies
                )
                await _send_state(websocket, gs)
                # Human peeks first; AI turns are deferred until after peek_done.

            # ── action ────────────────────────────────────────────────────────
            elif msg_type == "action":
                if gs is None:
                    await _send_error(
                        websocket, "No active game — send start_game first"
                    )
                    continue

                action: str = data.get("action", "")
                position: Optional[int] = data.get("position")

                try:
                    match action:
                        case "peek_done":
                            action_peek_done(gs)
                        case "tap":
                            action_tap(gs)
                        case "draw_up":
                            action_draw_up(gs)
                        case "draw_down":
                            action_draw_down(gs)
                        case "replace":
                            if position is None:
                                raise ActionError(
                                    "'position' (0–3) required for replace"
                                )
                            action_replace(gs, int(position))
                        case "discard":
                            action_discard(gs)
                        case _:
                            await _send_error(websocket, f"Unknown action: {action!r}")
                            continue

                    await _send_state(websocket, gs)
                    await _run_ai_turns(websocket, gs)

                except ActionError as e:
                    await _send_error(websocket, str(e))

            else:
                await _send_error(websocket, f"Unknown message type: {msg_type!r}")

    except WebSocketDisconnect:
        log.info("Client disconnected")
    except Exception:
        log.exception("Unhandled error in WebSocket handler")
