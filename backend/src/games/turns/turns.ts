import { Choice } from '../packs/choice.js';
import type { Pack } from '../packs/pack.js';
import { isPaused, tellEveryone, type Game, type Table } from '../game.js';

/** One way to play. The website has the words for it. */
export interface Way {
  id: string;
  /** What's on the clock: each prompt, all of them together, or one person's go before the other has theirs. */
  clock: 'prompt' | 'game' | 'person';
  ms: number;
  /** Other lengths the clock can be, in seconds, where there's a choice. */
  lengths?: number[];
  /** How many prompts, where each has its own clock. */
  prompts?: number;
  /** How many the performer may pick from before each prompt. */
  offer?: number;
}
/** As many as possible on one clock. */
export const SPEED: Way = { id: 'speed', clock: 'game', ms: 3 * 60_000 };
/** A fixed number, each with its own clock and a choice of two. */
export const CASUAL: Way = { id: 'casual', clock: 'prompt', ms: 90_000, prompts: 8, offer: 2 };
/** As many as they can in a minute, and then the other one has a go. */
export const EACH: Way = { id: 'each', clock: 'person', ms: 60_000 };
/** How many more to play when they aren't ready to stop. Even, so both get as many. */
export const ENCORE = 2;

interface Dealt {
  prompt: string;
  /** The name of its pack, which whoever guesses may know. */
  pack: string;
}
interface Done extends Dealt {
  performer: string;
  got: boolean;
}

/** One person gets a secret prompt and the other guesses, taking turns. Charades and drawing are both this. */
export class PromptTurns implements Game {
  protected choice: Choice<string>;
  private phase: 'choose' | 'ready' | 'play' | 'over' = 'choose';
  private way: Way | null = null;
  /** What they've picked before starting, with the seconds for each way where there's a choice. Both see it. */
  private plan: { way: string; seconds: Record<string, number> };
  /** How long the clock runs, as chosen at the start. */
  private ms = 0;
  protected performer: string;
  /** What the performer may pick from while they get ready. */
  private offer: Dealt[] = [];
  private now: Dealt = { prompt: '', pack: '' };
  /** Whether the performer has given a hint for this one. */
  private hinted = false;
  /** Goes up whenever there's something else to press for, so that a late press can't count for the next one. */
  private turn = 0;
  private history: Done[] = [];
  /** Where in the history the one that can be taken back is: the latest that wasn't cut short by the end of a go. */
  private latest = -1;
  /** Prompts to play, where that's fixed. */
  private total: number | null = null;
  /** How many have had their go, where each person has a clock. */
  private goes = 0;
  /** What's left on the clock, as of `since`, which is null while it's stopped. */
  private left = 0;
  private since: number | null = null;
  private cancel: (() => void) | null = null;

  constructor(
    protected table: Table,
    game: string,
    packs: readonly Pack[],
    private ways: readonly Way[],
    /** Other ways to play, which aren't played here. */
    private others: readonly string[] = [],
  ) {
    const timed = ways.filter((w) => w.lengths);
    this.plan = { way: ways[0]!.id, seconds: Object.fromEntries(timed.map((w) => [w.id, w.ms / 1000])) };
    this.choice = new Choice(table, game, packs);
    const players = table.players();
    this.performer = players[Math.floor(table.random() * players.length)]!.id;
  }

  stateFor(id: string): object {
    const { phase, way, performer, turn, history, left, since, now, offer } = this;
    const playing = phase === 'play',
      mine = id === performer;
    return {
      type: 'state',
      phase,
      choice: this.choice.stateFor(id),
      plan: this.plan,
      way: way?.id ?? null,
      clock: way?.clock ?? null,
      seconds: way ? this.ms / 1000 : null,
      performer,
      turn,
      // The secrets here: whoever is guessing never gets the prompt or the offer, not even hidden.
      prompt: playing && mine ? now.prompt : null,
      offer: phase === 'ready' && mine ? offer : [],
      pack: playing ? now.pack : null,
      hint: playing && this.hinted ? hintFor(now.prompt) : null,
      endsAt: since === null ? null : since + left,
      left: since === null ? left : Math.max(0, left - (this.table.now() - since)),
      score: history.filter((h) => h.got).length,
      /** How many were guessed from each person. */
      scores: Object.fromEntries(
        this.table.players().map((p) => [p.id, history.filter((h) => h.got && h.performer === p.id).length]),
      ),
      last: history.at(-1) ?? null,
      canOops: this.canOops(id),
      oopsPrompt: this.canOops(id) ? history[this.latest]!.prompt : null,
      history: phase === 'over' ? history : [],
      total: this.total,
      done: history.length,
      /** Whether they can play a few more once it's over. */
      encore: phase === 'over' && way?.clock === 'prompt',
    };
  }

  playerChanged(_: string, how: 'back' | 'away' | 'left') {
    if (this.phase !== 'play') return;
    if (how === 'away') this.stopClock();
    else if (how === 'back' && this.since === null && !isPaused(this.table)) this.runClock();
    else return;
    tellEveryone(this.table, this);
  }

  /**
   * `pack` ticks one, `set` picks a `way` and perhaps its `seconds`, `begin` starts with a way, the packs they saw and perhaps `seconds`, and `encore` and `again` go
   * on after the end. From the performer, with `turn`: `start` (with `pick`), `swap`, `hint`, `got` and `pass`, which
   * gives up on it. `oops`, from whoever performed the last one, says it wasn’t guessed after all.
   */
  receive(from: string, message: Record<string, unknown>) {
    if (isPaused(this.table) || !this.take(from, message)) return;
    tellEveryone(this.table, this);
  }

  private take(from: string, message: Record<string, unknown>): boolean {
    const { type, turn, pick, seconds } = message,
      { phase } = this;
    if (type === 'oops') return turn === this.turn && this.takeBack(from);
    if (phase === 'choose') {
      const way = this.ways.find((w) => w.id === message.way);
      if (type === 'set') return this.set(message);
      if (type !== 'begin') return this.choice.receive(from, message);
      if (!way || message.picked !== this.choice.picked) return false;
      if (seconds !== undefined && !way.lengths?.includes(seconds as number)) return false;
      const ms = seconds === undefined ? way.ms : (seconds as number) * 1000;
      Object.assign(this, { way, ms, total: way.prompts ?? null, goes: 0 });
      this.getReady();
      return true;
    }
    if (phase === 'over') {
      if (type === 'again') Object.assign(this, { phase: 'choose', way: null, total: null, history: [], latest: -1 });
      else if (type === 'encore' && this.way!.clock === 'prompt') {
        this.total! += ENCORE;
        this.getReady();
      } else return false;
      return true;
    }
    if (from !== this.performer || turn !== this.turn) return false;
    if (phase === 'ready') {
      const chosen = this.offer.length ? this.offer[Number.isInteger(pick) ? (pick as number) : -1] : this.deal(1)[0]!;
      if (type !== 'start' || !chosen) return false;
      this.phase = 'play';
      this.left = this.ms;
      this.play(chosen);
      this.runClock();
    } else if (type === 'swap') this.play(this.deal(1)[0]!);
    else if (type === 'hint' && !this.hinted) this.hinted = true;
    else if (type === 'got') this.finish(true);
    else if (type === 'pass') this.finish(false);
    else return false;
    return true;
  }

  private set({ way, seconds }: Record<string, unknown>) {
    const known = this.ways.find((w) => w.id === way);
    if (!known && !this.others.includes(way as string)) return false;
    if (seconds !== undefined && !known?.lengths?.includes(seconds as number)) return false;
    const chosen = seconds === undefined ? {} : { [way as string]: seconds as number };
    this.plan = { way: way as string, seconds: { ...this.plan.seconds, ...chosen } };
    return true;
  }

  /** A new prompt has come up. */
  protected onPrompt() {}
  /** A prompt is over, and goes into the history. */
  protected onDone() {}
  /** One wasn't guessed after all: the newest is 1 `ago`, the one before it 2. */
  protected onTakenBack(_ago: number) {}
  protected isPlaying(from: string, turn: unknown) {
    return this.phase === 'play' && from === this.performer && turn === this.turn;
  }
  protected get isOver() {
    return this.phase === 'over';
  }

  private canOops(id: string) {
    const done = this.history[this.latest];
    return !!done?.got && done.performer === id;
  }
  /** Only the record changes: the clock and what's next go on as they are. */
  private takeBack(from: string) {
    if (!this.canOops(from)) return false;
    this.history[this.latest] = { ...this.history[this.latest]!, got: false };
    this.onTakenBack(this.history.length - this.latest);
    return true;
  }

  private deal(count: number): Dealt[] {
    return this.choice.deal(count).map(({ item, pack }) => ({ prompt: item, pack: pack.name }));
  }
  private getReady() {
    this.stopClock();
    this.phase = 'ready';
    this.left = 0;
    this.offer = this.deal(this.way!.offer ?? 0);
    this.turn++;
  }
  private play(next: Dealt) {
    this.now = next;
    this.offer = [];
    this.hinted = false;
    this.turn++;
    this.onPrompt();
  }

  private finish(got: boolean, timeUp = false) {
    this.history.push({ ...this.now, performer: this.performer, got });
    this.onDone();
    const { clock } = this.way!;
    // A “got it” pressed just before a go ran out can still be taken back.
    if (!timeUp || clock === 'prompt') this.latest = this.history.length - 1;
    if (clock !== 'person' || timeUp)
      this.performer = this.table.players().find((p) => p.id !== this.performer)?.id ?? this.performer;
    if (clock !== 'prompt' && !timeUp) return this.play(this.deal(1)[0]!);
    if (clock === 'person') this.goes++;
    const over = clock === 'game' || (clock === 'person' ? this.goes >= 2 : this.history.length >= this.total!);
    if (!over) return this.getReady();
    this.stopClock();
    this.left = 0;
    this.phase = 'over';
    this.turn++;
  }

  private runClock() {
    this.since = this.table.now();
    this.cancel = this.table.later(this.left, () => {
      this.finish(false, true);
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

/** How many words, and what the first one starts with. */
export function hintFor(prompt: string) {
  return { words: prompt.split(/\s+/).length, letter: prompt.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? '' };
}
