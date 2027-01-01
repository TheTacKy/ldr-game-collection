import type { Sketch, StrokeMessage } from '../drawing/strokes';
import type { ChoiceState } from '../packs/PackPicker';
import type { Filter } from './strip/filters';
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
  /** The round of the whole set, which picks belong to. It stays when one photo is taken again. */
  set: number;
  /** How many seconds are counted before each photo. */
  timer: number;
  /** Whether the moments before each photo are filmed too. */
  clip: boolean;
  picked: { picks: number[]; layout: string } | null;
  /** Who is ready. */
  ready: string[];
  /** The creator hasn't chosen a strip yet. */
  fresh: boolean;
  /** Photos have begun, so somebody may have some to lose. */
  taken: boolean;
  /** The id of the strip's colour. */
  frame: string;
  /** What is done to the photos on the strip. */
  filter: Filter;
  /** Their own words on the strip, and who wrote them. */
  line: string;
  lineBy: string | null;
  /** Whether they want an idea for every photo. */
  prompts: boolean;
  /** Which packs those come from. */
  choice: ChoiceState;
  /** Both cues of the photos that had a different one each, once they've been taken. */
  halves: Half[];
  /** The photo one of them would like to take again, until the other has answered. */
  retake: { index: number; by: string } | null;
  /** The round of the last photo taken again that both of them have. */
  retaken: number | null;
  /** What each of them drew on the strip, and the layout it was drawn on. */
  doodles: Record<string, Sketch>;
  sheet: string;
}
export type StripStyle = Pick<Booth, 'frame' | 'filter' | 'line' | 'lineBy'>;
/** One change to it. */
export type StyleChange = { frame: string } | { filter: Filter } | { line: string };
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
  /** How many seconds to count. */
  count: number;
  /** Which photo is taken again, or null for the whole set. */
  only: number | null;
  /** Whether the moments before each photo are filmed too, which both were ready for. */
  clip: boolean;
  scene: Scene;
  strip: StripChoice;
  people: string[];
  /** One for each photo about to be taken, or none at all. */
  ideas: Idea[];
}
export interface Picks {
  from: string;
  round: number;
  picks: number[];
  layout: string;
}
/** Something the other person drew on the strip. */
export type DoodleMark = StrokeMessage & { by: string; round: number; layout: string };
export type BoothMessage =
  | ({ type: 'booth' } & Booth)
  | ({ type: 'start' } & Start)
  | ({ type: 'picks' } & Picks)
  | DoodleMark
  | { type: 'scene'; change: SceneChange }
  | { type: 'stop'; round: number };
