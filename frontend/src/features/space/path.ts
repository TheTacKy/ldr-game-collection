import type { Path } from '../room/places';
import type { Point } from '../room/room';

/** Units between two dots. */
const GAP = 26;
/** No dots under somebody's feet. */
const FIRST = 24;
/** A dot goes as their feet reach it, not once they are past it. */
const REACH = 12;

const along = ({ from, to }: Path, at: Point) => {
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  return far && ((at.x - from.x) * (to.x - from.x) + (at.y - from.y) * (to.y - from.y)) / far;
};

/** Counted back from the end, so that one lies exactly where they will stand. */
export function dotsAlong(path: Path): Point[] {
  const { from, to } = path,
    far = along(path, to),
    count = far ? Math.max(1, Math.floor((far - FIRST) / GAP) + 1) : 0;
  return Array.from({ length: count }, (_, i) => {
    const back = ((count - 1 - i) * GAP) / far;
    return { x: to.x - (to.x - from.x) * back, y: to.y - (to.y - from.y) * back };
  });
}

/** How many dots somebody has walked over. */
export function passedBy(path: Path, dots: readonly Point[], at: Point): number {
  const reached = along(path, at) + Math.min(REACH, along(path, path.to) * 0.2);
  const next = dots.findIndex((dot) => along(path, dot) > reached);
  return next < 0 ? dots.length : next;
}
