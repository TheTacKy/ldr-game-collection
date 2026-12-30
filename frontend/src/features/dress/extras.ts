import { EXTRA_LIMITS, OPTIONS, type Extra } from '../avatar/look';
import { EXTRA_BOXES } from './extraBoxes';

type Place = Omit<Extra, 'id'>;
export const NORMAL: Place = { x: 0, y: 0, size: 1, tilt: 0 };
export const nameOfExtra = (id: string) => OPTIONS.extra.find((option) => option.id === id)?.name ?? '';
export const isFull = (extras: readonly Extra[]) => extras.length >= EXTRA_LIMITS.count;

/** Puts it on in its normal place, or takes it off. */
export function toggle(extras: readonly Extra[], id: string): readonly Extra[] {
  if (extras.some((extra) => extra.id === id)) return extras.filter((extra) => extra.id !== id);
  return isFull(extras) ? extras : [...extras, { id, ...NORMAL }];
}

const between = (value: number, min: number, max: number) =>
  Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
/** How far each one may go: within the limits, and never so far that its middle leaves the picture. */
export function reach(id: string) {
  const { x, y } = EXTRA_BOXES[id] ?? { x: 32, y: 32 };
  return {
    x: [Math.max(-EXTRA_LIMITS.x, -4 - x), Math.min(EXTRA_LIMITS.x, 68 - x)],
    y: [Math.max(-EXTRA_LIMITS.y, -8 - y), Math.min(EXTRA_LIMITS.y, 100 - y)],
    size: EXTRA_LIMITS.size,
    tilt: [-EXTRA_LIMITS.tilt, EXTRA_LIMITS.tilt],
  } as const satisfies Record<keyof Place, readonly [number, number]>;
}
export function adjust(extras: readonly Extra[], id: string, change: Partial<Place>): readonly Extra[] {
  const limits = reach(id);
  return extras.map((extra) => {
    if (extra.id !== id) return extra;
    const next = { ...extra, ...change };
    for (const part of ['x', 'y', 'size', 'tilt'] as const) {
      const [min, max] = limits[part];
      next[part] = between(next[part], min, max);
    }
    return next;
  });
}

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** Where an arrow key moves something, or null for any other key. Shift takes bigger steps. */
export function nudge({ x, y }: Place, key: string, big: boolean): Pick<Place, 'x' | 'y'> | null {
  const way = ARROWS[key];
  return way ? { x: x + way[0] * (big ? 5 : 1), y: y + way[1] * (big ? 5 : 1) } : null;
}
