/**
 * Compact 2×2 grid showing an opponent's hand.
 * During play all cards are face-down; revealed at game_over.
 */
import { Card } from './Card';
import type { PlayerState } from '../types/game';
import './OpponentHand.css';

interface OpponentHandProps {
  player: PlayerState;
  isActive: boolean;
  tapped?: boolean;
}

export function OpponentHand({ player, isActive, tapped }: OpponentHandProps) {
  const far  = [player.hand[2], player.hand[3]];
  const near = [player.hand[0], player.hand[1]];

  return (
    <div className={`opponent-hand ${isActive ? 'opponent-hand--active' : ''}`}>
      <div className="opponent-hand__grid">
        {/* Opponents face us, so their near row appears at the top of our screen */}
        <div className="opponent-hand__row">
          {near.map(hc => (
            <Card key={hc.pos} card={hc.card} size="sm" />
          ))}
        </div>
        <div className="opponent-hand__row">
          {far.map(hc => (
            <Card key={hc.pos} card={hc.card} size="sm" />
          ))}
        </div>
      </div>
      <div className="opponent-hand__info">
        <span className="opponent-hand__name">
          {player.name}
          {tapped && <span className="opponent-hand__tapped"> (tapped)</span>}
        </span>
        {player.score !== null && (
          <span className="opponent-hand__score">{player.score} pts</span>
        )}
        {isActive && <span className="opponent-hand__indicator">●</span>}
      </div>
    </div>
  );
}
