import './Card.css';
import type { CardData } from '../types/game';

interface CardProps {
  card: CardData | null;          // null = face-down
  size?: 'sm' | 'md' | 'lg';
  selectable?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  label?: string;                 // e.g. "Near" or position annotation
  onClick?: () => void;
}

export function Card({
  card,
  size = 'md',
  selectable = false,
  selected = false,
  dimmed = false,
  label,
  onClick,
}: CardProps) {
  const classes = [
    'card',
    `card--${size}`,
    card ? 'card--face-up' : 'card--face-down',
    card?.is_red ? 'card--red' : 'card--black',
    selectable ? 'card--selectable' : '',
    selected ? 'card--selected' : '',
    dimmed ? 'card--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!card) {
    return (
      <button
        className={classes}
        onClick={selectable ? onClick : undefined}
        disabled={!selectable}
        aria-label={label ?? 'Face-down card'}
      >
        <div className="card__back-pattern" />
        {label && <span className="card__label">{label}</span>}
      </button>
    );
  }

  return (
    <button
      className={classes}
      onClick={selectable ? onClick : undefined}
      disabled={!selectable}
      aria-label={`${card.rank} of ${card.suit}${label ? `, ${label}` : ''}`}
    >
      <span className="card__corner card__corner--tl">
        <span className="card__rank">{card.rank}</span>
        <span className="card__suit">{card.suit}</span>
      </span>
      <span className="card__center-suit">{card.suit}</span>
      <span className="card__corner card__corner--br" aria-hidden="true">
        <span className="card__rank">{card.rank}</span>
        <span className="card__suit">{card.suit}</span>
      </span>
      {label && <span className="card__label">{label}</span>}
    </button>
  );
}
