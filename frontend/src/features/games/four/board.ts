/** The boards they can pick, in the order the server numbers them. */
export const BOARDS = [
  { id: 0, name: 'Default', about: '7 across, 6 up' },
  { id: 1, name: 'Bigger', about: '8 across, 7 up' },
  { id: 2, name: 'Biggest', about: '9 across, 7 up' },
];

type Board = readonly (string | null)[];

/** What's in one column, for people who can't see the board. From the bottom up, as pieces fall. */
export function describeColumn(
  board: Board,
  column: number,
  who: (id: string) => string,
  columns: number,
  rows: number,
): string {
  const pieces = Array.from({ length: rows }, (_, i) => board[(rows - 1 - i) * columns + column]).filter((p) => !!p);
  const inside = pieces.length ? pieces.map((id) => who(id!)).join(', ') : 'empty';
  return `Column ${column + 1}: ${inside}${pieces.length === rows ? ', full' : ''}`;
}

/** Where a piece dropped in this column would end up, or -1 if it's full. */
export function landing(board: Board, column: number, columns: number, rows: number) {
  let cell = (rows - 1) * columns + column;
  while (cell >= 0 && board[cell]) cell -= columns;
  return cell < 0 ? -1 : cell;
}

/** The column a key means: a number names one, and arrows step from `from`, if a column has focus. */
export function columnForKey(key: string, from: number | null, columns: number): number | null {
  if (/^[1-9]$/.test(key)) return Number(key) <= columns ? Number(key) - 1 : null;
  const way = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
  if (!way) return null;
  if (from === null) return way > 0 ? 0 : columns - 1;
  return Math.min(columns - 1, Math.max(0, from + way));
}
