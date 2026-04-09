/**
 * Contextual action panel shown above the human player's hand.
 * Renders different controls depending on the current game phase.
 * Includes a persistent collapsible rules reference.
 */
import { useState } from 'react';
import { Card } from './Card';
import { RulesContent } from './RulesContent';
import type { CardData, Phase } from '../types/game';
import './ActionPanel.css';

interface ActionPanelProps {
  phase: Phase;
  isHumanTurn: boolean;
  drawnCard: CardData | null;
  tapperIdx: number | null;
  onPeekDone: () => void;
  onTap: () => void;
  onDiscard: () => void;
  // onReplace is handled by clicking cards in PlayerHand
}

export function ActionPanel({
  phase,
  isHumanTurn,
  drawnCard,
  tapperIdx,
  onPeekDone,
  onTap,
  onDiscard,
}: ActionPanelProps) {
  const [showRules, setShowRules] = useState(false);

  // Rules toggle appended to every in-game panel (not peek, not game_over).
  const rulesToggle = phase !== 'peek' && phase !== 'game_over' && (
    <div className="action-panel__rules-section">
      <button
        className="action-panel__rules-btn"
        onClick={() => setShowRules(v => !v)}
        aria-expanded={showRules}
      >
        <span>Rules</span>
        <span className={`action-panel__rules-chevron ${showRules ? 'action-panel__rules-chevron--open' : ''}`}>▾</span>
      </button>
      {showRules && (
        <div className="action-panel__rules-body">
          <RulesContent />
        </div>
      )}
    </div>
  );

  if (phase === 'peek') {
    return (
      <div className="action-panel">
        <p className="action-panel__hint">
          Memorize your two near cards — you won't be able to look again.
        </p>
        <button className="action-btn action-btn--primary" onClick={onPeekDone}>
          Got it — start the game
        </button>
      </div>
    );
  }

  if (phase === 'game_over') {
    return null; // ScoreBoard takes over
  }

  if (!isHumanTurn) {
    return (
      <div className="action-panel action-panel--waiting">
        <span className="action-panel__spinner" />
        <span className="action-panel__hint">Waiting for opponent…</span>
        {rulesToggle}
      </div>
    );
  }

  if (phase === 'choose') {
    return (
      <div className="action-panel">
        <p className="action-panel__hint">Click a pile to draw, or tap to end the round.</p>
        <div className="action-panel__buttons">
          {tapperIdx === null && (
            <button className="action-btn action-btn--danger" onClick={onTap}>
              Tap (end game)
            </button>
          )}
        </div>
        {rulesToggle}
      </div>
    );
  }

  if (phase === 'drew_down') {
    return (
      <div className="action-panel">
        <div className="action-panel__drawn-area">
          <span className="action-panel__hint">You drew:</span>
          {drawnCard && <Card card={drawnCard} size="md" />}
          <span className="action-panel__drawn-value">
            {drawnCard ? `${drawnCard.value} pts` : ''}
          </span>
        </div>
        <p className="action-panel__hint action-panel__hint--sm">
          Click a card in your hand to replace it, or discard this card.
        </p>
        <div className="action-panel__buttons">
          <button className="action-btn action-btn--danger" onClick={onDiscard}>
            Discard drawn card
          </button>
        </div>
        {rulesToggle}
      </div>
    );
  }

  if (phase === 'drew_up') {
    return (
      <div className="action-panel">
        <div className="action-panel__drawn-area">
          <span className="action-panel__hint">You drew:</span>
          {drawnCard && <Card card={drawnCard} size="md" />}
          <span className="action-panel__drawn-value">
            {drawnCard ? `${drawnCard.value} pts` : ''}
          </span>
        </div>
        <p className="action-panel__hint action-panel__hint--sm">
          Click a card in your hand to replace it. (You must replace one.)
        </p>
        {rulesToggle}
      </div>
    );
  }

  return null;
}
