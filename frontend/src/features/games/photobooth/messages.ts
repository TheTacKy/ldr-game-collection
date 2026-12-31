import type { ChoiceState } from '../packs/PackPicker';
import type { Scene, SceneChange } from './scene/scene';

/** What goes on the strip: its layout, and the small print under the photos. */
export interface StripChoice {
  layout: string;
  title: boolean;
  date: boolean;
}
/** The photobooth as it stands. */
export interface Booth {
  strip: StripChoice;
  scene: Scene;
  round: number;
  picked: { picks: number[]; layout: string } | null;
  /** Who is ready. */
  ready: string[];
  /** The creator hasn't chosen a strip yet. */
  fresh: boolean;
  /** Photos have begun, so somebody may have some to lose. */
  taken: boolean;
  /** The id of the strip's colour. */
  frame: string;
  /** Their own words on the strip, and who wrote them. */
  line: string;
  lineBy: string | null;
  /** Whether they want an idea for every photo. */
  prompts: boolean;
  /** Which packs those come from. */
  choice: ChoiceState;
  /** Both cues of the photos that had a different one each, once they've been taken. */
  halves: Half[];
}
export type StripStyle = Pick<Booth, 'frame' | 'line' | 'lineBy'>;
export interface Half {
  photo: number;
  /** By person. */
  cues: Record<string, string>;
}
/** What to act out in one photo. */
export interface Idea {
  text: string;
  /** The other person has a different one, which this device isn't told yet. */
  half: boolean;
}
/** Everything needed to take one set of photos in step with everybody else. */
export interface Start {
  round: number;
  at: number;
  /** From one photo to the next, in milliseconds. */
  every: number;
  scene: Scene;
  strip: StripChoice;
  people: string[];
  /** One for each photo, or none at all. */
  ideas: Idea[];
}
export interface Picks {
  from: string;
  round: number;
  picks: number[];
  layout: string;
}
export type BoothMessage =
  | ({ type: 'booth' } & Booth)
  | ({ type: 'start' } & Start)
  | ({ type: 'picks' } & Picks)
  | { type: 'scene'; change: SceneChange }
  | { type: 'stop'; round: number };
