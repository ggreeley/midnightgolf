/**
 * Human player's 2×2 hand.
 *
 * Layout (from player's perspective):
 *   [pos 2] [pos 3]   ← far row  — initially unknown
 *   [pos 0] [pos 1]   ← near row — initially peeked
 *
 * When `selectablePositions` is provided the player is choosing which card
 * to replace; clicking a card fires onSelectPosition.
 */
import { Card } from './Card';
import type { HandCard, Phase } from '../types/game';
import './PlayerHand.css';

interface PlayerHandProps {
  hand: HandCard[];
  phase: Phase;
  selectablePositions?: number[];   // positions the player can click to replace
  onSelectPosition?: (pos: number) => void;
}

// Near positions (0, 1) are the only ones revealed during the peek phase.
const NEAR_POSITIONS = new Set([0, 1]);

export function PlayerHand({ hand, phase, selectablePositions = [], onSelectPosition }: PlayerHandProps) {
  // hand[0], hand[1] = near (bottom); hand[2], hand[3] = far (top)
  const far  = [hand[2], hand[3]];
  const near = [hand[0], hand[1]];

  const renderCard = (hc: HandCard) => {
    const selectable = selectablePositions.includes(hc.pos);
    // Cards are only revealed during the peek phase (near row only).
    // After peek, all positions stay face-down — memory is the game.
    const showFaceUp = phase === 'peek' && NEAR_POSITIONS.has(hc.pos);
    return (
      <div key={hc.pos} className="player-hand__slot">
        <Card
          card={showFaceUp ? hc.card : null}
          size="lg"
          selectable={selectable}
          onClick={selectable ? () => onSelectPosition?.(hc.pos) : undefined}
        />
      </div>
    );
  };

  return (
    <div className="player-hand">
      <div className="player-hand__label">Your Hand</div>
      <div className="player-hand__grid">
        <div className="player-hand__row player-hand__row--far">
          {far.map(renderCard)}
        </div>
        <div className="player-hand__row player-hand__row--near">
          {near.map(renderCard)}
        </div>
      </div>
    </div>
  );
}
