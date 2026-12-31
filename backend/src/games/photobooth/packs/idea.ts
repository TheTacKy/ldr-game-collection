/** Something to act out in one photo: the same for both, or a different secret cue each. */
export type Idea = string | Halves;
export interface Halves {
  id: string;
  cues: readonly [string, string];
}
