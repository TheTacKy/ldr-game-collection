import type { Point } from '../room/room';

/** Which way somebody looks after a step: the way they went, or as before when they only went up or down. */
export function facing(wasLeft: boolean, from: Point, to: Point): boolean {
  const across = to.x - from.x;
  return Math.abs(across) < 0.5 ? wasLeft : across < 0;
}
