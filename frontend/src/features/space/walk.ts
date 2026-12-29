import type { Floor, Point, Spot } from '../room/room';

/** Units a second, so crossing the floor takes about three seconds. */
export const SPEED = 420;

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

/** One step of `ms` milliseconds toward a place, stopping exactly on it. */
export function stepToward(from: Point, to: Point, ms: number): Point {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    far = Math.hypot(dx, dy),
    share = (SPEED * ms) / 1000 / far;
  return !far || share >= 1 ? to : { x: from.x + dx * share, y: from.y + dy * share };
}

/** One step in the direction of the arrow keys that are down. */
export function stepBy(from: Point, keys: ReadonlySet<string>, ms: number, { width, height }: Floor): Point {
  const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
    dy = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
  if (!dx && !dy) return from;
  const reach = (SPEED * ms) / 1000 / Math.hypot(dx, dy);
  return { x: clamp(from.x + dx * reach, width), y: clamp(from.y + dy * reach, height) };
}

/** Where to stand on a game: beside the other person, and low enough to leave its name readable. */
export const standOn = ({ x, y, w, h }: Pick<Spot, 'x' | 'y' | 'w' | 'h'>, index: number): Point => ({
  x: x + w / 2 - 45 + index * 90,
  y: y + h - 10,
});
