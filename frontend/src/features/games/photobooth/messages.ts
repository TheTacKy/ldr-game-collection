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
  /** A pose to try, once somebody has asked for one. */
  pose: string | null;
}
/** Everything needed to take one set of photos in step with everybody else. */
export interface Start {
  round: number;
  at: number;
  scene: Scene;
  strip: StripChoice;
  people: string[];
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
