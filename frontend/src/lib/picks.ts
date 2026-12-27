export const PHOTO_COUNT = 6;
export const SLOT_COUNT = 4;

/** Adds a photo to the next free slot, or takes it out if it is already picked. */
export function togglePick(picks: readonly number[], photo: number): number[] {
  if (picks.includes(photo)) return picks.filter((p) => p !== photo);
  return picks.length < SLOT_COUNT ? [...picks, photo] : [...picks];
}
