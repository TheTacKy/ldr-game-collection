/** Where a key goes from one card on the board. Null if it isn't for moving around. */
export function move(from: number, key: string, columns: number, count: number): number | null {
  const start = from - (from % columns),
    end = Math.min(start + columns, count) - 1;
  switch (key) {
    case 'ArrowLeft':
      return Math.max(from - 1, start);
    case 'ArrowRight':
      return Math.min(from + 1, end);
    case 'ArrowUp':
      return from < columns ? from : from - columns;
    case 'ArrowDown':
      return from + columns < count ? from + columns : from;
    case 'Home':
      return start;
    case 'End':
      return end;
    default:
      return null;
  }
}
