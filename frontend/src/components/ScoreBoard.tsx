import type { PlayerState } from '../types/game';
import './ScoreBoard.css';

interface ScoreBoardProps {
  players: PlayerState[];
  scores: Record<number, number>;
  onPlayAgain: () => void;
}

export function ScoreBoard({ players, scores, onPlayAgain }: ScoreBoardProps) {
  const sorted = [...players].sort((a, b) => (scores[a.idx] ?? 0) - (scores[b.idx] ?? 0));
  const winner = sorted[0];

  return (
    <div className="scoreboard">
      <div className="scoreboard__trophy">⛳</div>
      <h2 className="scoreboard__headline">
        {winner.is_human ? 'You win!' : `${winner.name} wins!`}
      </h2>

      <div className="scoreboard__rows">
        {sorted.map((p, rank) => (
          <div key={p.idx} className={`scoreboard__row ${rank === 0 ? 'scoreboard__row--winner' : ''}`}>
            <span className="scoreboard__rank">#{rank + 1}</span>
            <span className="scoreboard__name">{p.is_human ? 'You' : p.name}</span>
            <div className="scoreboard__hand">
              {p.hand.map(hc => (
                <span key={hc.pos} className={`scoreboard__chip ${hc.card?.is_red ? 'scoreboard__chip--red' : ''}`}>
                  {hc.card ? `${hc.card.rank}${hc.card.suit}` : '?'}
                </span>
              ))}
            </div>
            <span className="scoreboard__score">{scores[p.idx]} pts</span>
          </div>
        ))}
      </div>

      <button className="scoreboard__again-btn" onClick={onPlayAgain}>
        Play again
      </button>
    </div>
  );
}
