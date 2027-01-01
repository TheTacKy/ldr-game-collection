/** How far an arrow key goes, and Page up and down, as a part of what's in sight. */
const STEP = 0.25;
const PAGE = 0.9;

/**
 * Where the part of a tall strip that's in sight begins, without going past its ends. Everything here is a share of
 * the strip's height, and `share` is how much of it is in sight.
 */
export const seen = (top: number, share: number) => Math.max(0, Math.min(1 - share, top));

/** Where a key goes from `top`, or null if it isn't for moving. */
export function keyMove(key: string, top: number, share: number): number | null {
  const by: Record<string, number> = { ArrowUp: -STEP, ArrowDown: STEP, PageUp: -PAGE, PageDown: PAGE };
  if (key === 'Home') return 0;
  if (key === 'End') return seen(1, share);
  return key in by ? seen(top + by[key]! * share, share) : null;
}
