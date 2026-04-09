/**
 * The centre of the table: face-down draw pile and face-up discard pile.
 * Clicking either pile during CHOOSE phase fires the corresponding action.
 */
import { Card } from './Card';
import type { CardData, Phase } from '../types/game';
import './DeckArea.css';

interface DeckAreaProps {
  deckDownCount: number;
  deckUpTop: CardData | null;
  phase: Phase;
  isHumanTurn: boolean;
  onDrawDown: () => void;
  onDrawUp: () => void;
}

export function DeckArea({
  deckDownCount,
  deckUpTop,
  phase,
  isHumanTurn,
  onDrawDown,
  onDrawUp,
}: DeckAreaProps) {
  const canAct = isHumanTurn && phase === 'choose';

  return (
    <div className={`deck-area ${canAct ? 'deck-area--active' : ''}`}>
      {/* Face-down pile */}
      <div className="deck-area__pile">
        <div className={`deck-area__pile-label ${canAct && deckDownCount > 0 ? 'deck-area__pile-label--drawable' : ''}`}>
          Draw
        </div>
        <div className="deck-area__stack">
          {/* Stack depth illusion */}
          {deckDownCount > 2 && <div className="deck-area__ghost deck-area__ghost--3" />}
          {deckDownCount > 1 && <div className="deck-area__ghost deck-area__ghost--2" />}
          <Card
            card={null}
            size="md"
            selectable={canAct && deckDownCount > 0}
            onClick={onDrawDown}
            label="Draw"
          />
        </div>
        <div className="deck-area__count">{deckDownCount} left</div>
      </div>

      {/* Divider */}
      <div className="deck-area__divider" />

      {/* Face-up discard pile */}
      <div className="deck-area__pile">
        <div className={`deck-area__pile-label ${canAct && deckUpTop ? 'deck-area__pile-label--drawable' : ''}`}>
          {canAct && deckUpTop ? '↑ DRAW' : 'DISCARD'}
        </div>
        <div className="deck-area__discard">
          {deckUpTop ? (
            <Card
              card={deckUpTop}
              size="md"
              selectable={canAct}
              onClick={onDrawUp}
            />
          ) : (
            <div className="deck-area__empty-slot" />
          )}
        </div>
        <div className="deck-area__count">
          {deckUpTop ? `${deckUpTop.rank}${deckUpTop.suit} · ${deckUpTop.value} pts` : 'Empty'}
        </div>
      </div>
    </div>
  );
}
