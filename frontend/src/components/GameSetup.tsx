import { useState } from 'react';
import type { Strategy } from '../types/game';
import { RulesContent } from './RulesContent';
import './GameSetup.css';

const STRATEGY_KEYS: Strategy[] = ['conservative', 'softmax', 'greedy', 'aggressive'];

const STRATEGY_LABELS: Record<Strategy, string> = {
  conservative: 'Conservative — taps early, low risk tolerance',
  softmax:      'Balanced — standard risk/reward',
  greedy:       'Greedy — always takes the highest expected-value move',
  aggressive:   'Aggressive — holds on for a very low score before tapping',
};

function randomStrategy(): Strategy {
  return STRATEGY_KEYS[Math.floor(Math.random() * STRATEGY_KEYS.length)];
}

interface GameSetupProps {
  onStart: (nPlayers: number, strategies: Strategy[]) => void;
  connected: boolean;
}

export function GameSetup({ onStart, connected }: GameSetupProps) {
  const [nPlayers, setNPlayers] = useState(2);
  const [strategies, setStrategies] = useState<Strategy[]>(['softmax', 'softmax', 'softmax', 'softmax']);
  const [chooseStrategies, setChooseStrategies] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const opponents = nPlayers - 1;

  const setStrategy = (idx: number, strat: Strategy) => {
    setStrategies(prev => {
      const next = [...prev];
      next[idx] = strat;
      return next;
    });
  };

  const handleStart = () => {
    const finalStrategies = chooseStrategies
      ? strategies.slice(0, opponents)
      : Array.from({ length: opponents }, randomStrategy);
    onStart(nPlayers, finalStrategies);
  };

  return (
    <div className="game-setup">
      <div className="game-setup__card">
        <header className="game-setup__header">
          <div className="game-setup__flag">⛳</div>
          <h1 className="game-setup__title">Midnight Golf</h1>
          <p className="game-setup__subtitle">
            Low score wins. Memory, strategy, and a little luck.
          </p>
        </header>

        <div className="game-setup__section">
          <label className="game-setup__label">Number of players</label>
          <div className="game-setup__player-btns">
            {[2, 3, 4, 5].map(n => (
              <button
                key={n}
                className={`game-setup__player-btn ${nPlayers === n ? 'game-setup__player-btn--active' : ''}`}
                onClick={() => setNPlayers(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="game-setup__note">You + {opponents} opponent{opponents > 1 ? 's' : ''}</p>
        </div>

        {opponents > 0 && (
          <div className="game-setup__section">
            <div className="game-setup__strategy-header">
              <label className="game-setup__label">Opponent strategies</label>
              <button
                className={`game-setup__strategy-toggle ${chooseStrategies ? 'game-setup__strategy-toggle--active' : ''}`}
                onClick={() => setChooseStrategies(v => !v)}
              >
                {chooseStrategies ? 'Random instead' : 'Choose'}
              </button>
            </div>
            {chooseStrategies ? (
              Array.from({ length: opponents }).map((_, i) => (
                <div key={i} className="game-setup__strategy-row">
                  <span className="game-setup__strategy-name">Player {i + 2}</span>
                  <select
                    className="game-setup__select"
                    value={strategies[i]}
                    onChange={e => setStrategy(i, e.target.value as Strategy)}
                  >
                    {(Object.entries(STRATEGY_LABELS) as [Strategy, string][]).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
              ))
            ) : (
              <p className="game-setup__note">
                Opponent strategies will be assigned randomly each game.
              </p>
            )}
          </div>
        )}

        <button
          className="game-setup__start-btn"
          onClick={handleStart}
          disabled={!connected}
        >
          {connected ? 'Deal Cards' : 'Connecting…'}
        </button>

        {/* Collapsible rules inside the main card */}
        <div className="game-setup__rules-toggle-row">
          <button
            className="game-setup__rules-toggle"
            onClick={() => setShowRules(v => !v)}
            aria-expanded={showRules}
          >
            <span>How to play</span>
            <span className={`game-setup__rules-chevron ${showRules ? 'game-setup__rules-chevron--open' : ''}`}>▾</span>
          </button>
        </div>
        {showRules && (
          <div className="game-setup__rules-body">
            <RulesContent />
          </div>
        )}
      </div>
    </div>
  );
}
