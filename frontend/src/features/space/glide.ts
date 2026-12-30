import type { Point } from '../room/room';

/** Where somebody is drawn, and how fast they move there, in units a second. */
export interface Motion extends Point {
  vx: number;
  vy: number;
}

/** How far behind their real place people are drawn: enough to hide the gaps between the other person's steps. */
export const BEHIND_MS = 120;
/** Our own place is known at every moment, so this only softens starting, stopping and turning. */
export const OWN_BEHIND_MS = 70;

/** Too little to see: close enough to stop for good. */
const NEAR = 0.3;
const SLOW = 6;

/** Follows a place like a soft spring that never swings past it, so speed changes gradually whatever happens. */
export function glide(from: Motion, to: Point, ms: number, behind = BEHIND_MS): Motion {
  const pull = 2000 / behind,
    seconds = ms / 1000,
    fade = Math.exp(-pull * seconds);
  const along = (at: number, speed: number, goal: number) => {
    const off = at - goal,
      push = (speed + pull * off) * seconds;
    return [goal + (off + push) * fade, (speed - pull * push) * fade] as const;
  };
  const [x, vx] = along(from.x, from.vx, to.x),
    [y, vy] = along(from.y, from.vy, to.y);
  const there = Math.hypot(x - to.x, y - to.y) < NEAR && Math.hypot(vx, vy) < SLOW;
  return there ? { x: to.x, y: to.y, vx: 0, vy: 0 } : { x, y, vx, vy };
}

export const resting = ({ x, y, vx, vy }: Motion, to: Point) => x === to.x && y === to.y && !vx && !vy;
