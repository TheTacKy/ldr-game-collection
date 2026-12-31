import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { ENCORE } from '../turns/turns.js';
import type { Album } from './album.js';
import { isMark, Page, shown, type Stroke } from './page.js';

export interface Step {
  phase: 'squiggle' | 'draw';
  ms: number;
}

/** Both draw at the same time, in secret, and then look at the two drawings side by side. */
export abstract class DrawTogether implements Game {
  private phase: Step['phase'] | 'ready' | 'show' | 'over' = 'ready';
  private round = 0;
  /** Who is ready for the next step, or done with their drawing. */
  private pressed = new Set<string>();
  private pages = new Map<string, Page>();
  /** What's left on the clock, as of `since`, which is null while it's stopped. */
  private left = 0;
  private since: number | null = null;
  private cancel: (() => void) | null = null;

  constructor(
    protected table: Table,
    private album: Album,
    private way: string,
    /** What each round is made of. */
    private steps: readonly Step[],
    private rounds: number,
    /** Goes up with every step, so that a late press can't count for the next one. */
    public turn: number,
  ) {}

  /** A round is starting. */
  protected onRound() {}
  /** Both drawings of a step are finished. The last step puts them in the album. */
  protected abstract onStep(phase: Step['phase'], drawn: Record<string, readonly Stroke[]>, album: Album): void;
  /** What this person needs to know for their drawing. */
  protected abstract extras(id: string, phase: Step['phase']): object;

  get isOver() {
    return this.phase === 'over';
  }

  stateFor(id: string): object {
    const { phase, left, since, album } = this,
      step = this.steps.find((s) => s.phase === phase);
    return {
      type: 'state',
      way: this.way,
      phase,
      turn: this.turn,
      round: this.round,
      rounds: this.rounds,
      pressed: [...this.pressed],
      endsAt: since === null ? null : since + left,
      left: since === null ? left : Math.max(0, left - (this.table.now() - since)),
      // Only their own. The other drawing stays a secret until both are finished.
      strokes: this.pages.get(id)?.strokes ?? [],
      undone: this.pages.get(id)?.undone ?? [],
      ...(step && this.extras(id, step.phase)),
      ...(phase === 'show' && { drawings: album.all.slice(-2) }),
      ...(phase === 'over' && { drawings: album.all, fresh: this.round * 2, encore: true }),
    };
  }

  playerChanged(_: string, how: 'back' | 'away' | 'left') {
    if (!this.isDrawing) return;
    if (how === 'away') this.stopClock();
    else if (how === 'back' && this.since === null && !isPaused(this.table)) this.runClock();
    else return;
    tellEveryone(this.table, this);
  }

  /** `done`, with `turn`, from both goes on to the next step. The rest is drawing, and `encore` after the end. */
  receive(from: string, message: Record<string, unknown>) {
    const { type, turn } = message;
    if (isMark(type)) {
      // Lines still count while the other person is away, as they may have been on their way already.
      if (this.isDrawing && turn === this.turn && !this.pressed.has(from)) this.pages.get(from)?.take(message);
      return;
    }
    if (isPaused(this.table)) return;
    if (type === 'encore' && this.isOver) {
      this.rounds += ENCORE;
      this.enter('ready');
    } else if (type === 'done' && turn === this.turn && !this.isOver && !this.pressed.has(from)) {
      this.pressed.add(from);
      if (this.table.players().every((p) => this.pressed.has(p.id))) this.goOn();
    } else return;
    tellEveryone(this.table, this);
  }

  private get isDrawing() {
    return this.steps.some((s) => s.phase === this.phase);
  }

  private goOn() {
    const at = this.steps.findIndex((s) => s.phase === this.phase);
    if (at < 0) {
      if (this.phase === 'show' && this.round >= this.rounds) return this.enter('over');
      this.round++;
      this.onRound();
    } else {
      this.stopClock();
      const drawn = Object.fromEntries([...this.pages].map(([id, page]) => [id, shown(page.strokes)]));
      this.pages.clear();
      this.onStep(this.steps[at]!.phase, drawn, this.album);
    }
    const next = this.steps[at + 1];
    if (!next) return this.enter('show');
    this.enter(next.phase);
    this.pages = new Map(this.table.players().map((p) => [p.id, new Page(next.phase === 'squiggle')]));
    this.left = next.ms;
    this.runClock();
  }
  private enter(phase: DrawTogether['phase']) {
    this.phase = phase;
    this.left = 0;
    this.pressed.clear();
    this.turn++;
  }

  private runClock() {
    this.since = this.table.now();
    this.cancel = this.table.later(this.left, () => {
      this.goOn();
      tellEveryone(this.table, this);
    });
  }
  private stopClock() {
    if (this.since === null) return;
    this.cancel?.();
    this.left = Math.max(0, this.left - (this.table.now() - this.since));
    this.since = this.cancel = null;
  }
}
