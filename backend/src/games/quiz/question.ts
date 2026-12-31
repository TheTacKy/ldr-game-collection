import type { Pack } from '../packs/pack.js';

interface Shared {
  /** The question itself, which is also what tells it apart. Its pack can be reworded, but then it counts as new. */
  id: string;
  /** Something to ask once the answers are out. */
  more: string;
}
/** All are about one person, except `likely`, which is about them both and finishes “Who’s more likely to…”. */
export type Question = Shared &
  (
    | { kind: 'write' }
    | { kind: 'pick'; choices: readonly string[] }
    | { kind: 'number'; min: number; max: number }
    | { kind: 'likely' }
  );
export type QuizPack = Pack<Question>;

export const write = (id: string, more: string): Question => ({ kind: 'write', id, more });
export const pick = (id: string, choices: readonly string[], more: string): Question => ({
  kind: 'pick',
  id,
  choices,
  more,
});
export const number = (id: string, min: number, max: number, more: string): Question => ({
  kind: 'number',
  id,
  min,
  max,
  more,
});
export const likely = (id: string, more: string): Question => ({ kind: 'likely', id, more });

/** What a game is planned with: `tap` and `write` are about one person, and only `write` needs typing. */
export type Group = 'tap' | 'write' | 'likely';
export const groupOf = ({ kind }: Question): Group => (kind === 'pick' || kind === 'number' ? 'tap' : kind);
