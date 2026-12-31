import type { ChoiceState } from '../packs/PackPicker';

export interface Face {
  id: string;
  name: string;
  /** Whether its other half is the same card. */
  twin: boolean;
}
export type Size = 'quick' | 'evening' | 'long';
export type Way = 'turns' | 'together';
export interface MemoryState {
  phase: 'choose' | 'play' | 'keep' | 'over';
  /** Sent back with every press, so that a late one can't count for something else. */
  step: number;
  choice: ChoiceState;
  size: Size;
  way: Way;
  pairs: number;
  /** How many misses to stay under together. */
  target: number;
  /** A face is null while it's down. The server doesn't tell us what it is. */
  cards: { face: Face | null; by: string | null }[];
  up: number[];
  /** The pair that was just found. */
  last: number[];
  turn: string;
  misses: number;
  /** The place of the card we're keeping. */
  mine: number | null;
  theyKept: boolean;
  kept: { id: string; face: Face }[];
  /** Whether they kept the same card, or two that belong together. */
  fit: 'same' | 'partners' | null;
}
