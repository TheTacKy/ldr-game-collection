/** Adds a photo to the next free slot, or takes it out if it is already picked. */
export function togglePick(picks: readonly number[], photo: number, slots: number): number[] {
  if (picks.includes(photo)) return picks.filter((p) => p !== photo);
  // With a single slot, choosing another photo simply swaps it.
  if (slots === 1) return [photo];
  return picks.length < slots ? [...picks, photo] : [...picks];
}
