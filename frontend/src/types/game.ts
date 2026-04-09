export type Phase =
  | 'lobby'
  | 'peek'
  | 'choose'
  | 'drew_down'
  | 'drew_up'
  | 'game_over';

export type Strategy = 'softmax' | 'greedy' | 'conservative' | 'aggressive';

export interface CardData {
  id: number;
  rank: string;
  suit: string;
  value: number;
  is_red: boolean;
}

/** One slot in a player's 2×2 hand. */
export interface HandCard {
  pos: number;          // 0–3; 0,1 = near row, 2,3 = far row
  known_to_self: boolean;
  card: CardData | null; // null = face-down / unknown to viewer
}

export interface PlayerState {
  idx: number;
  name: string;
  is_human: boolean;
  hand: HandCard[];     // always 4 elements
  score: number | null; // null during play; revealed at game_over
}

export interface GameState {
  game_id: string;
  phase: Phase;
  current_player_idx: number;
  players: PlayerState[];
  deck_down_count: number;
  deck_up_top: CardData | null;
  drawn_card: CardData | null;  // only present when it is the human's turn and they drew
  tapper_idx: number | null;
  game_over: boolean;
  scores: Record<number, number> | null;
  your_player_idx: number;      // always 0 in single-player
}

export type ServerMessage =
  | { type: 'game_state'; state: GameState }
  | { type: 'error'; message: string };

export type ClientAction =
  | { type: 'start_game'; n_players: number; strategies: Strategy[] }
  | { type: 'action'; action: 'peek_done' }
  | { type: 'action'; action: 'tap' }
  | { type: 'action'; action: 'draw_up' }
  | { type: 'action'; action: 'draw_down' }
  | { type: 'action'; action: 'replace'; position: number }
  | { type: 'action'; action: 'discard' };
