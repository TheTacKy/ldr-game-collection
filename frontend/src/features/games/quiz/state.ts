import type { ChoiceState } from '../packs/PackPicker';

export interface Done {
  text: string;
  subject: string;
  answer: string;
  guess: string;
  right: boolean;
  worth: 1 | 2;
}
export interface Both {
  text: string;
  /** Who each of them picked. */
  picks: Record<string, string>;
}
export interface QuizState {
  phase: 'choose' | 'answer' | 'mark' | 'reveal' | 'over';
  choice: ChoiceState;
  length: string;
  turn: number;
  index: number;
  total: number;
  kind: 'write' | 'pick' | 'number' | 'likely' | null;
  text: string;
  choices: string[];
  min: number;
  max: number;
  pack: string | null;
  /** Who the question is about, or null for both. */
  subject: string | null;
  /** The one before this was skipped. */
  skipped: boolean;
  /** Points for knowing this one. */
  worth: 1 | 2;
  mine: string | null;
  answered: string[];
  /** Null until this person may see them. */
  answers: Record<string, string> | null;
  /** Whether the guess matches, if there's nothing to decide. Only for the person it's about. */
  exact: boolean | null;
  /** Whether the guess counted, once the person it's about has said. */
  right: boolean | null;
  more: string | null;
  score: Record<string, number>;
  history: Done[];
  /** The questions about them both, for the end. */
  both: Both[];
}
/** Tells the server about a press on what's showing now. */
export type Say = (type: string, more?: object) => void;
