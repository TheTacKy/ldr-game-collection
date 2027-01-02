import type { Point, Spot } from '../room/room';

/** Units a second, so crossing the floor takes about three seconds. */
export const SPEED = 420;

/** One step of `ms` milliseconds toward a place, stopping exactly on it. */
export function stepToward(from: Point, to: Point, ms: number): Point {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    far = Math.hypot(dx, dy),
    share = (SPEED * ms) / 1000 / far;
  return !far || share >= 1 ? to : { x: from.x + dx * share, y: from.y + dy * share };
}

/** One step in the direction of the arrow keys that are down. */
export function stepBy(from: Point, keys: ReadonlySet<string>, ms: number): Point {
  const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
    dy = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
  if (!dx && !dy) return from;
  const reach = (SPEED * ms) / 1000 / Math.hypot(dx, dy);
  return { x: from.x + dx * reach, y: from.y + dy * reach };
}

/** The flat platforms that show where to stand on a game. */
export const PLATFORM = { w: 72, h: 26 };
/** Where to stand on a game, in the middle of a platform: beside the other person, at the right so that its name stays readable. */
export const standOn = ({ x, y, w, h }: Pick<Spot, 'x' | 'y' | 'w' | 'h'>, index: number): Point => ({
  x: x + w - 124 + index * 78,
  y: y + h - 26,
});
