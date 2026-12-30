import { EXTRA_LIMITS, OPTIONS, type Extra } from '../avatar/look';
import { EXTRA_BOXES } from '../avatar/people';

type Place = Omit<Extra, 'id'>;
const PLACE = ['x', 'y', 'size', 'tilt'] as const;
/** Where it sits by itself. Real eyes are higher up in a photo than drawn ones are. */
export const normalPlace = (id: string, ownFace: boolean): Place => ({
  x: 0,
  y: ownFace && id === 'glasses' ? -10 : 0,
  size: 1,
  tilt: 0,
});
/** The box around it in its normal place, measured from its middle. */
export function boxOf(id: string) {
  const { x, y, width, height } = EXTRA_BOXES[id] ?? { x: 0, y: 0, width: 64, height: 64 };
  return { x: x + width / 2, y: y + height / 2, width, height };
}
export const nameOfExtra = (id: string) => OPTIONS.extra.find((option) => option.id === id)?.name ?? '';
export const isFull = (extras: readonly Extra[]) => extras.length >= EXTRA_LIMITS.count;

/** Puts it on in its normal place, or takes it off. */
export function toggle(extras: readonly Extra[], id: string, ownFace: boolean): readonly Extra[] {
  if (extras.some((extra) => extra.id === id)) return extras.filter((extra) => extra.id !== id);
  return isFull(extras) ? extras : [...extras, { id, ...normalPlace(id, ownFace) }];
}

const between = (value: number, min: number, max: number) =>
  Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
/** How far each one may go: within the limits, and never so far that its middle leaves the picture. */
export function reach(id: string) {
  const { x, y } = boxOf(id);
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
    for (const part of PLACE) {
      const [min, max] = limits[part];
      next[part] = between(next[part], min, max);
    }
    return next;
  });
}

/** For another kind of face: whatever was never moved goes to its normal place there. */
export const refit = (extras: readonly Extra[], ownFace: boolean): readonly Extra[] =>
  extras.map((extra) => {
    const before = normalPlace(extra.id, !ownFace);
    return PLACE.every((part) => extra[part] === before[part])
      ? { ...extra, ...normalPlace(extra.id, ownFace) }
      : extra;
  });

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
