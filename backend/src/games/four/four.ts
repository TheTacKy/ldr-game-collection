import { isPaused, tellEveryone, type Game, type Table } from '../game.js';

export const COLUMNS = 7;
export const ROWS = 6;
/** Whose piece is in each place, row by row from the top. */
type Board = (string | null)[];

/** The line of four or more through `cell`, or null. */
export function winningLine(board: Board, cell: number): number[] | null {
  const owner = board[cell],
    column = cell % COLUMNS,
    row = Math.floor(cell / COLUMNS);
  if (!owner) return null;
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ] as const) {
    // prettier-ignore
    const line = [cell];
    for (const way of [1, -1])
      for (let step = 1; ; step++) {
        const x = column + dx * way * step,
          y = row + dy * way * step;
        if (x < 0 || x >= COLUMNS || y < 0 || y >= ROWS || board[y * COLUMNS + x] !== owner) break;
        line.push(y * COLUMNS + x);
      }
    if (line.length >= 4) return line;
  }
  return null;
}

/** Take turns dropping pieces. Four in a line wins, and the loser starts the next one. */
export class FourInARow implements Game {
  private board: Board = Array(COLUMNS * ROWS).fill(null);
  private moves = 0;
  private last: number | null = null;
  private line: number[] = [];
  private winner: string | null = null;
  private starter: string;
  private turn: string;

  constructor(private table: Table) {
    const players = table.players();
    this.starter = players[Math.floor(table.random() * players.length)]!.id;
    this.turn = this.starter;
  }

  stateFor() {
    const { board, moves, last, line, winner, turn } = this;
    return { type: 'state', board, moves, last, line, winner, turn, full: moves === board.length };
  }
  playerChanged() {}

  receive(from: string, { type, column, move }: Record<string, unknown>) {
    if (isPaused(this.table)) return;
    const over = !!this.winner || this.moves === this.board.length;
    if (type === 'again' && over) {
      // After a draw, whoever didn't start the last one.
      this.starter = this.other(this.winner ?? this.starter);
      Object.assign(this, { board: Array(COLUMNS * ROWS).fill(null), moves: 0, last: null, line: [], winner: null });
      this.turn = this.starter;
      return tellEveryone(this.table, this);
    }
    // `move` says which move they were looking at, so a double click can't become two.
    if (type !== 'drop' || over || from !== this.turn || move !== this.moves) return;
    if (!Number.isInteger(column) || (column as number) < 0 || (column as number) >= COLUMNS) return;
    let cell = (ROWS - 1) * COLUMNS + (column as number);
    while (cell >= 0 && this.board[cell]) cell -= COLUMNS;
    if (cell < 0) return;
    this.board[cell] = from;
    this.moves++;
    this.last = cell;
    this.line = winningLine(this.board, cell) ?? [];
    if (this.line.length) this.winner = from;
    else this.turn = this.other(from);
    tellEveryone(this.table, this);
  }

  private other(id: string) {
    return this.table.players().find((p) => p.id !== id)?.id ?? id;
  }
}
