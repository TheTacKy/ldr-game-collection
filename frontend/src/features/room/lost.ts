/** How much longer somebody's place is held, such as 0:42. */
export function timeLeft(awayUntil: number, now: number): string {
  const seconds = Math.max(0, Math.ceil((awayUntil - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
