/** Off until they have nicer pictures than emojis. `true` brings the buttons and their effects back. */
export const REACTIONS_ON: boolean = false;

/** The same kinds as the server passes on, in the order of their buttons. */
export const REACTIONS = [
  { kind: 'hearts', label: 'Hearts', symbol: '❤️' },
  { kind: 'like', label: 'Like', symbol: '👍' },
  { kind: 'balloons', label: 'Balloons', symbol: '🎈' },
  { kind: 'confetti', label: 'Confetti', symbol: '🎉' },
  { kind: 'fireworks', label: 'Fireworks', symbol: '🎆' },
  { kind: 'rain', label: 'Rain', symbol: '🌧️' },
] as const;
export type ReactionKind = (typeof REACTIONS)[number]['kind'];

/** As it arrives from the server. */
export interface Sent {
  from: string;
  kind: ReactionKind;
}
/** One on the screen. */
export interface Floating {
  key: number;
  kind: ReactionKind;
}

/** Long enough to enjoy, and gone before it gets in the way of a face. */
export const SHOW_MS = 2500;
export const AT_ONCE = 5;

export const added = (floating: Floating[], next: Floating) => [...floating, next].slice(-AT_ONCE);
