import { isPaused, tellEveryone, type Game, type Table } from '../game.js';

/** Speed: as many as possible on one clock. */
export const SPEED_MS = 3 * 60_000;
/** Casual: a fixed number, each with its own clock. */
export const CASUAL_PROMPTS = 8;
export const CASUAL_MS = 90_000;

interface Done {
  prompt: string;
  performer: string;
  got: boolean;
}

/** One person gets a secret prompt and the other guesses, taking turns. Charades and drawing are both this. */
export class PromptTurns implements Game {
  private phase: 'choose' | 'ready' | 'play' | 'over' = 'choose';
  private mode: 'speed' | 'casual' | null = null;
  protected performer: string;
  private prompt = '';
  /** Goes up with every prompt, so that a late press can't count for the next one. */
  private turn = 0;
  private history: Done[] = [];
  /** What's left on the clock, as of `since`, which is null while it's stopped. */
  private left = 0;
  private since: number | null = null;
  private cancel: (() => void) | null = null;

  constructor(
    protected table: Table,
    private list: string,
    private prompts: readonly string[],
  ) {
    const players = table.players();
    this.performer = players[Math.floor(table.random() * players.length)]!.id;
  }

  stateFor(id: string): object {
    const { phase, mode, performer, turn, history, left, since } = this;
    return {
      type: 'state',
      phase,
      mode,
      performer,
      turn,
      // The one secret here: whoever is guessing never gets it, not even hidden.
      prompt: phase === 'play' && id === performer ? this.prompt : null,
      endsAt: since === null ? null : since + left,
      left: since === null ? left : Math.max(0, left - (this.table.now() - since)),
      score: history.filter((h) => h.got).length,
      last: history.at(-1) ?? null,
      history: phase === 'over' ? history : [],
      total: mode === 'casual' ? CASUAL_PROMPTS : null,
      done: history.length,
    };
  }

  playerChanged(_: string, how: 'back' | 'away' | 'left') {
    if (this.phase !== 'play') return;
    if (how === 'away') this.stopClock();
    else if (how === 'back' && this.since === null && !isPaused(this.table)) this.runClock();
    else return;
    tellEveryone(this.table, this);
  }

  receive(from: string, message: Record<string, unknown>) {
    const { type, mode, turn } = message;
    if (isPaused(this.table)) return;
    if (type === 'choose' && this.phase === 'choose' && (mode === 'speed' || mode === 'casual')) {
      this.mode = mode;
      this.phase = 'ready';
    } else if (type === 'again' && this.phase === 'over') {
      Object.assign(this, { phase: 'choose', mode: null, history: [] });
    } else if (from !== this.performer || turn !== this.turn) return;
    else if (type === 'start' && this.phase === 'ready') {
      this.phase = 'play';
      this.left = this.mode === 'speed' ? SPEED_MS : CASUAL_MS;
      this.next();
      this.runClock();
    } else if (type === 'swap' && this.phase === 'play') this.next();
    else if (type === 'got' && this.phase === 'play') this.finish(true);
    else return;
    tellEveryone(this.table, this);
  }

  /** A new prompt has come up. */
  protected onPrompt() {}
  /** A prompt is over, and goes into the history. */
  protected onDone() {}
  protected isPlaying(from: string, turn: unknown) {
    return this.phase === 'play' && from === this.performer && turn === this.turn;
  }
  protected get isOver() {
    return this.phase === 'over';
  }

  private next() {
    this.prompt = this.prompts[this.table.draw(this.list, this.prompts.length)]!;
    this.turn++;
    this.onPrompt();
  }

  private finish(got: boolean) {
    this.history.push({ prompt: this.prompt, performer: this.performer, got });
    this.onDone();
    this.performer = this.table.players().find((p) => p.id !== this.performer)?.id ?? this.performer;
    const over = this.mode === 'speed' ? !got : this.history.length === CASUAL_PROMPTS;
    if (!over && this.mode === 'speed') return this.next();
    this.stopClock();
    this.left = 0;
    this.phase = over ? 'over' : 'ready';
  }

  private runClock() {
    this.since = this.table.now();
    this.cancel = this.table.later(this.left, () => {
      this.finish(false);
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
