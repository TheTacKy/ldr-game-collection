export const COLUMNS = 7;
export const ROWS = 6;

/** What's in one column, for people who can't see the board. From the bottom up, as pieces fall. */
export function describeColumn(board: readonly (string | null)[], column: number, who: (id: string) => string): string {
  const pieces = Array.from({ length: ROWS }, (_, i) => board[(ROWS - 1 - i) * COLUMNS + column]).filter((p) => !!p);
  const inside = pieces.length ? pieces.map((id) => who(id!)).join(', ') : 'empty';
  return `Column ${column + 1}: ${inside}${pieces.length === ROWS ? ', full' : ''}`;
}
