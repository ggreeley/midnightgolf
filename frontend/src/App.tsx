import { useCallback, useMemo } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { GameSetup } from './components/GameSetup';
import { PlayerHand } from './components/PlayerHand';
import { OpponentHand } from './components/OpponentHand';
import { DeckArea } from './components/DeckArea';
import { ActionPanel } from './components/ActionPanel';
import { ScoreBoard } from './components/ScoreBoard';
import type { Strategy } from './types/game';
import './App.css';

export default function App() {
  const { gameState: gs, status, error, send } = useWebSocket();

  // ── Derived state ──────────────────────────────────────────────────────────
  const isHumanTurn = gs ? gs.current_player_idx === gs.your_player_idx : false;

  const humanPlayer = gs?.players.find(p => p.is_human) ?? null;
  const opponents   = gs?.players.filter(p => !p.is_human) ?? [];

  /**
   * Positions the human can click to replace when in a replace phase.
   * During drew_up: all 4 positions.
   * During drew_down: all 4 positions (player may choose any).
   */
  const selectablePositions = useMemo(() => {
    if (!gs || !isHumanTurn) return [];
    if (gs.phase === 'drew_up' || gs.phase === 'drew_down') {
      return [0, 1, 2, 3];
    }
    return [];
  }, [gs, isHumanTurn]);

  // ── Action dispatchers ─────────────────────────────────────────────────────
  const startGame = useCallback((nPlayers: number, strategies: Strategy[]) => {
    send({ type: 'start_game', n_players: nPlayers, strategies });
  }, [send]);

  const handlePeekDone  = useCallback(() => send({ type: 'action', action: 'peek_done' }), [send]);
  const handleTap       = useCallback(() => send({ type: 'action', action: 'tap' }), [send]);
  const handleDrawUp    = useCallback(() => send({ type: 'action', action: 'draw_up' }), [send]);
  const handleDrawDown  = useCallback(() => send({ type: 'action', action: 'draw_down' }), [send]);
  const handleDiscard   = useCallback(() => send({ type: 'action', action: 'discard' }), [send]);
  const handleReplace   = useCallback((pos: number) => {
    send({ type: 'action', action: 'replace', position: pos });
  }, [send]);


  // ── Render: connection state ───────────────────────────────────────────────
  if (status === 'disconnected') {
    return (
      <div className="app app--centered">
        <div className="app__status-badge app__status-badge--error">
          Connection lost — reconnecting…
        </div>
      </div>
    );
  }

  // ── Render: lobby / no active game ────────────────────────────────────────
  if (!gs || gs.phase === 'lobby') {
    return (
      <div className="app app--centered">
        <GameSetup onStart={startGame} connected={status === 'connected'} />
      </div>
    );
  }

  // ── Render: game over ─────────────────────────────────────────────────────
  if (gs.phase === 'game_over' && gs.scores) {
    return (
      <div className="app app--centered">
        <ScoreBoard
          players={gs.players}
          scores={gs.scores}
          onPlayAgain={() => {
            // Reset to lobby — user picks new settings
            window.location.reload();
          }}
        />
      </div>
    );
  }

  // ── Render: active game ────────────────────────────────────────────────────
  return (
    <div className="app">
      {/* Header */}
      <header className="app__header">
        <span className="app__logo">⛳ Midnight Golf</span>
        <div className="app__header-right">
          {gs.tapper_idx !== null && (
            <span className="app__tap-badge">
              Final round — {gs.players[gs.tapper_idx].name} tapped
            </span>
          )}
          <span className="app__deck-count">{gs.deck_down_count} cards left</span>
        </div>
      </header>

      {/* Error toast */}
      {error && <div className="app__error-toast">{error}</div>}

      {/* Table */}
      <main className="app__table">
        {/* Opponents row */}
        <div className="app__opponents">
          {opponents.map(p => (
            <OpponentHand
              key={p.idx}
              player={p}
              isActive={gs.current_player_idx === p.idx}
              tapped={gs.tapper_idx === p.idx}
            />
          ))}
        </div>

        {/* Centre: draw piles */}
        <div className="app__centre">
          <DeckArea
            deckDownCount={gs.deck_down_count}
            deckUpTop={gs.deck_up_top}
            phase={gs.phase}
            isHumanTurn={isHumanTurn}
            onDrawDown={handleDrawDown}
            onDrawUp={handleDrawUp}
          />
        </div>

        {/* Human player hand */}
        {humanPlayer && (
          <div className={`app__player-area ${isHumanTurn ? 'app__player-area--active' : ''}`}>
            <ActionPanel
              phase={gs.phase}
              isHumanTurn={isHumanTurn}
              drawnCard={gs.drawn_card}
              tapperIdx={gs.tapper_idx}
              onPeekDone={handlePeekDone}
              onTap={handleTap}
              onDiscard={handleDiscard}
            />
            <PlayerHand
              hand={humanPlayer.hand}
              phase={gs.phase}
              selectablePositions={selectablePositions}
              onSelectPosition={handleReplace}
            />
          </div>
        )}
      </main>
    </div>
  );
}
