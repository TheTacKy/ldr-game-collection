import { isPaused, tellEveryone, type Game, type Table } from '../game.js';

/** Columns and rows of each board they can pick. */
export const BOARDS = [
  [7, 6],
  [8, 7],
  [9, 7],
] as const;
/** Whose piece is in each place, row by row from the top. */
type Board = (string | null)[];

/** The line of four or more through `cell`, or null. */
export function winningLine(board: Board, cell: number, columns: number, rows: number): number[] | null {
  const owner = board[cell],
    column = cell % columns,
    row = Math.floor(cell / columns);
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
        if (x < 0 || x >= columns || y < 0 || y >= rows || board[y * columns + x] !== owner) break;
        line.push(y * columns + x);
      }
    if (line.length >= 4) return line;
  }
  return null;
}

/**
 * Take turns dropping pieces. Four in a line wins, and the loser starts the next one.
 * Whoever moved last may ask to have that move back.
 */
export class FourInARow implements Game {
  private phase: 'choose' | 'play' = 'choose';
  /** Which of the boards they picked. */
  private size = 0;
  private columns: number = BOARDS[0][0];
  private rows: number = BOARDS[0][1];
  private board: Board = [];
  /** Where each piece went, in order. */
  private cells: number[] = [];
  private line: number[] = [];
  private winner: string | null = null;
  private starter: string;
  private turn: string;
  /** Who is waiting to hear whether they may take their move back. */
  private asking: string | null = null;
  /** Whether the newest move has had its one question, or isn't new because a later one was taken back. */
  private asked = false;

  constructor(private table: Table) {
    const players = table.players();
    this.starter = players[Math.floor(table.random() * players.length)]!.id;
    this.turn = this.starter;
    this.clear();
  }

  stateFor(id: string) {
    const { phase, size, columns, rows, board, line, winner, turn, asking } = this;
    const moves = this.cells.length,
      last = this.cells.at(-1) ?? null,
      canAsk = last !== null && !this.asked && board[last] === id;
    const full = moves === board.length;
    return { type: 'state', phase, size, columns, rows, board, moves, last, line, winner, turn, full, asking, canAsk };
  }
  playerChanged(_: string, how: 'back' | 'away' | 'left') {
    if (how !== 'left' || !this.asking) return;
    this.asking = null;
    tellEveryone(this.table, this);
  }

  /**
   * Before it starts: `size` picks a board, and `begin` starts with the one they saw. After that `drop`, `askBack` and
   * `answerBack`, and between games `again` or `change`, which goes back to the boards.
   */
  receive(from: string, message: Record<string, unknown>) {
    if (isPaused(this.table) || !this.take(from, message)) return;
    tellEveryone(this.table, this);
  }

  /** Does what was sent, if it's allowed. Returns whether anything changed. */
  private take(from: string, { type, column, move, board, yes }: Record<string, unknown>) {
    const moves = this.cells.length,
      over = !!this.winner || moves === this.board.length;
    if (this.phase === 'choose') {
      if (type === 'begin' && board === this.size) this.phase = 'play';
      else return type === 'size' && this.pick(board);
      return true;
    }
    // `move` says which move they were looking at, so a late or double click can't count for another.
    const current = move === moves;
    if (type === 'answerBack') {
      if (!current || !this.asking || from === this.asking || typeof yes !== 'boolean') return false;
      if (yes) this.takeBack();
      this.asking = null;
      return true;
    }
    // Nothing else happens until the question is answered.
    if (this.asking) return false;
    if (type === 'again' && over) {
      this.restart();
      return true;
    }
    if (!current) return false;
    if (type === 'change' && (moves === 0 || over)) {
      if (over) this.restart();
      this.phase = 'choose';
      return true;
    }
    if (type === 'askBack') {
      const last = this.cells.at(-1);
      if (last === undefined || this.asked || this.board[last] !== from) return false;
      this.asking = from;
      this.asked = true;
      return true;
    }
    return type === 'drop' && !over && from === this.turn && this.drop(from, column);
  }

  private pick(board: unknown) {
    const size = typeof board === 'number' ? BOARDS[board] : undefined;
    if (!size || board === this.size) return false;
    this.size = board as number;
    [this.columns, this.rows] = size;
    this.clear();
    return true;
  }

  private drop(from: string, column: unknown) {
    if (!Number.isInteger(column) || (column as number) < 0 || (column as number) >= this.columns) return false;
    let cell = (this.rows - 1) * this.columns + (column as number);
    while (cell >= 0 && this.board[cell]) cell -= this.columns;
    if (cell < 0) return false;
    this.board[cell] = from;
    this.cells.push(cell);
    this.asked = false;
    this.line = winningLine(this.board, cell, this.columns, this.rows) ?? [];
    if (this.line.length) this.winner = from;
    else this.turn = this.other(from);
    return true;
  }

  private takeBack() {
    this.board[this.cells.pop()!] = null;
    this.turn = this.asking!;
    this.winner = null;
    this.line = [];
  }

  /** A new game, begun by whoever lost. After a draw, by whoever didn't start the last one. */
  private restart() {
    this.starter = this.other(this.winner ?? this.starter);
    this.turn = this.starter;
    this.clear();
  }

  private clear() {
    this.board = Array(this.columns * this.rows).fill(null);
    Object.assign(this, { cells: [], line: [], winner: null, asked: false });
  }

  private other(id: string) {
    return this.table.players().find((p) => p.id !== id)?.id ?? id;
  }
}
