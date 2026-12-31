import type { Table } from '../game.js';
import { CASUAL, PromptTurns, SPEED } from '../turns/turns.js';
import { PACKS } from './packs/index.js';

/** The page is this many units across and down, whatever size it is on each screen. */
const PAGE = { width: 1600, height: 1000 };
const COLORS = 5;
const WIDTHS = 2;
/** Far more than anybody draws in 90 seconds, and small enough to send all of them at the end. */
export const MOST_POINTS = 8000;
interface Stroke {
  color: number;
  width: number;
  /** x, y, x, y… */
  points: number[];
}

const below = (value: unknown, limit: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < limit;
const readPoints = (input: unknown): number[] | null =>
  Array.isArray(input) &&
  input.length > 0 &&
  input.length % 2 === 0 &&
  input.every((n, i) => below(n, (i % 2 ? PAGE.height : PAGE.width) + 1))
    ? input
    : null;

/** Draw it, while the other person guesses out loud. */
export class DrawAndGuess extends PromptTurns {
  private strokes: Stroke[] = [];
  private points = 0;
  /** One for each prompt in the history. */
  private drawings: Stroke[][] = [];

  constructor(table: Table) {
    super(table, 'drawing', PACKS, [CASUAL, SPEED]);
  }
  override stateFor(id: string) {
    return { ...super.stateFor(id), strokes: this.strokes, ...(this.isOver && { drawings: this.drawings }) };
  }

  override receive(from: string, message: Record<string, unknown>) {
    const { type, turn, color, width } = message;
    if (type !== 'stroke' && type !== 'more' && type !== 'undo' && type !== 'clear') {
      if (type === 'again' && this.isOver) this.drawings = [];
      return super.receive(from, message);
    }
    // Lines still count while the other person is away, as they may have been on their way already.
    if (!this.isPlaying(from, turn)) return;
    if (type === 'undo') this.points -= (this.strokes.pop()?.points.length ?? 0) / 2;
    else if (type === 'clear') this.wipe();
    else {
      const points = readPoints(message.points);
      if (!points || this.points + points.length / 2 > MOST_POINTS) return;
      if (type === 'stroke') {
        if (!below(color, COLORS) || !below(width, WIDTHS)) return;
        this.strokes.push({ color, width, points: [...points] });
      } else if (this.strokes.length) this.strokes.at(-1)!.points.push(...points);
      else return;
      this.points += points.length / 2;
      return this.table.sendOthers(from, { type, turn, color, width, points });
    }
    this.table.sendOthers(from, { type, turn });
  }

  protected override onPrompt() {
    this.wipe();
  }
  protected override onDone() {
    this.drawings.push(this.strokes);
    this.wipe();
  }
  private wipe() {
    this.strokes = [];
    this.points = 0;
  }
}
