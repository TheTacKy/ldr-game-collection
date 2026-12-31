import { Choice } from '../packs/choice.js';
import type { Pack } from '../packs/pack.js';
import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { readNote } from './note.js';
import { CLOSING, PACKS, textOf, wildcards, type Card } from './packs/index.js';

export const MOST_KEPT = 10;
/** How often a deal that may have a wildcard gets one. Never twice in a row makes that about every fifth deal. */
const WILD_CHANCE = 0.25;
interface Dealt {
  item: Card;
  pack: Pack<Card>;
}
const show = ({ item, pack }: Dealt) => ({
  text: textOf(item),
  pack: pack.name,
  sides: typeof item === 'string' ? null : item.sides,
  wild: pack === wildcards,
});

/** Two cards on the table. One person picks and answers first, then the other, and they swap for the next. */
export class QuestionCards implements Game {
  private choice: Choice<Card>;
  private phase: 'choose' | 'pick' | 'answer' | 'last' | 'over' = 'choose';
  private picker: string;
  private cards: Dealt[] = [];
  /** Where the next new card goes, so that the one left behind doesn't move. */
  private gap = 0;
  private now: Dealt | null = null;
  private closing = '';
  private kept: Dealt[] = [];
  /** How things were before the last skip, until the next card is taken. */
  private skipped: { cards: Dealt[]; kept: Dealt[]; wildLast: boolean } | null = null;
  private wildLast = false;
  /** Who has used their “dig deeper”, and who used it on this card. */
  private digs = new Set<string>();
  private dug: string | null = null;
  /** Who has written their last note. The room has the note itself. */
  private noted = new Set<string>();
  /** Who has started a note on the final page, and not left it yet. */
  private writing = new Set<string>();
  /** What each has chosen on a “this or that” card. Secret until both have. */
  private sides = new Map<string, number>();
  /** Goes up with every step, so that a late press can't count for the next one. */
  private turn = 0;

  constructor(private table: Table) {
    this.choice = new Choice(table, 'cards', PACKS);
    const players = table.players();
    this.picker = players[Math.floor(table.random() * players.length)]!.id;
  }

  stateFor(id: string) {
    const { phase, sides, now } = this,
      picking = phase === 'pick',
      other = this.table.players().find((p) => p.id !== id)?.id ?? '';
    const theirs = [...sides].find(([who]) => who !== id)?.[1] ?? null;
    return {
      type: 'state',
      phase,
      choice: this.choice.stateFor(id),
      picker: this.picker,
      turn: this.turn,
      cards: picking ? this.cards.map(show) : [],
      now: phase === 'last' ? { text: this.closing, pack: 'One last card', sides: null } : now && show(now),
      mine: sides.get(id) ?? null,
      theirs: this.bothChose ? theirs : null,
      /** The other person has chosen a side, and it's this person's go. */
      waiting: theirs !== null && !this.bothChose,
      kept: picking ? this.usable.map(show) : [],
      saved: this.kept.length,
      canUnskip: picking && !!this.skipped,
      /** Whether each can still ask the other to dig deeper. */
      digs: { mine: !this.digs.has(id), theirs: !this.digs.has(other) },
      dug: this.dug,
      noteSent: this.noted.has(id),
      theirNote: this.noted.has(other),
      theirWriting: this.writing.has(other),
    };
  }
  /** A dropped or new connection may have lost what they were writing. Their page says so again if it hasn't. */
  playerChanged(id: string) {
    if (this.writing.delete(id)) tellEveryone(this.table, this);
  }

  /**
   * `pack` ticks one and `begin` deals, with the packs they saw. The rest come with `turn`: `take` and `bring` (with
   * `pick`) choose from the table or the kept ones, `side` (with `pick`) answers a “this or that”, and then `next`,
   * `skip` or `keep`. `unskip` takes back a skip, and `dig` asks whoever answers first to say more. `change` goes back
   * to the packs. `last`, `finish` and `resume` are for the end. So are `note` (with `text`) and `writing` (with `on`, and never
   * what), without a turn.
   */
  receive(from: string, message: Record<string, unknown>) {
    // Whether they are writing is heard while it's paused too, as nothing moves on with it.
    const heard =
      message.type === 'writing' ? this.write(from, message.on) : !isPaused(this.table) && this.take(from, message);
    if (!heard) return;
    tellEveryone(this.table, this);
  }

  private take(from: string, message: Record<string, unknown>): boolean {
    const { type, turn } = message,
      { phase, now } = this,
      pick = Number.isInteger(message.pick) ? (message.pick as number) : -1;
    if (phase === 'choose') {
      if (type !== 'begin') return this.choice.receive(from, message);
      if (message.picked !== this.choice.picked) return false;
      const fits = ({ pack }: Dealt) => pack === wildcards || this.choice.on.includes(pack);
      this.cards = this.cards.filter(fits);
      if (!this.skipped?.cards.every(fits)) this.skipped = null;
      this.digs.clear();
      this.pickNext();
      return true;
    }
    if (type === 'note') return this.note(from, message.text);
    if (turn !== this.turn) return false;
    if (phase === 'last' || phase === 'over') {
      if (type === 'resume') this.pickNext();
      else if (type === 'finish' && phase === 'last') this.go('over');
      else return false;
      return true;
    }
    if (type === 'last') {
      if (now) this.swap();
      this.closing = CLOSING[this.table.deal('cards:closing', CLOSING, 1)[0]!]!;
      this.go('last');
      return true;
    }
    if (phase === 'pick') {
      if (type === 'change') this.go('choose');
      else if (type === 'unskip') {
        if (!this.skipped) return false;
        ({ cards: this.cards, kept: this.kept } = this.skipped);
        // One that came with the skip has been seen too.
        this.wildLast ||= this.skipped.wildLast;
        this.skipped = null;
        this.go('pick');
      } else if (from !== this.picker) return false;
      else if (type === 'skip') {
        const old = this.cards;
        this.skipped = { cards: old, kept: this.kept, wildLast: this.wildLast };
        this.cards = [];
        this.pickNext(old);
      } else {
        const card = type === 'take' ? this.cards[pick] : type === 'bring' ? this.usable[pick] : undefined;
        if (!card) return false;
        if (type === 'take') this.gap = pick;
        this.cards = this.cards.filter((c) => c !== card);
        this.kept = this.kept.filter((c) => c !== card);
        this.skipped = null;
        this.go('answer');
        this.now = card;
      }
      return true;
    }
    if (type === 'side') {
      if (typeof now!.item === 'string' || this.bothChose || !now!.item.sides[pick]) return false;
      this.sides.set(from, pick);
    } else if (type === 'dig') {
      if (from === this.picker || this.digs.has(from) || typeof now!.item !== 'string' || now!.pack === wildcards)
        return false;
      this.digs.add(from);
      this.dug = from;
    } else if (type === 'next') {
      if (typeof now!.item !== 'string' && !this.bothChose) return false;
      this.swap();
      this.pickNext();
    } else if (this.bothChose) return false;
    else if (type === 'skip') {
      this.skipped = this.beforeNow();
      this.pickNext();
    } else if (type === 'keep' && this.kept.length < MOST_KEPT) {
      this.kept.push(now!);
      this.pickNext();
    } else return false;
    return true;
  }

  /** One each, only on the final page. */
  private note(from: string, input: unknown) {
    const text = readNote(input);
    if (this.phase !== 'over' || this.noted.has(from) || !text) return false;
    this.noted.add(from);
    this.writing.delete(from);
    this.table.leaveNote(from, text);
    return true;
  }
  private write(from: string, on: unknown) {
    if (typeof on !== 'boolean' || this.phase !== 'over' || this.noted.has(from)) return false;
    if (this.writing.has(from) === on) return false;
    if (on) this.writing.add(from);
    else this.writing.delete(from);
    return true;
  }
  /** The table with the open card back in its place, or back with the kept ones if it came from there. */
  private beforeNow() {
    const { now, cards, kept, gap, wildLast } = this;
    return cards.length < 2
      ? { cards: cards.toSpliced(gap, 0, now!), kept, wildLast }
      : { cards, kept: [...kept, now!], wildLast };
  }
  private get bothChose() {
    return this.sides.size > 1;
  }
  /** A personal card they kept waits until both want its pack again. */
  private get usable() {
    const { on } = this.choice;
    return this.kept.filter(({ pack }) => pack.kind !== 'personal' || on.includes(pack));
  }
  private go(phase: QuestionCards['phase']) {
    this.phase = phase;
    this.now = null;
    this.dug = null;
    this.sides.clear();
    this.writing.clear();
    this.turn++;
  }
  private swap() {
    this.picker = this.table.players().find((p) => p.id !== this.picker)?.id ?? this.picker;
  }
  private dealWild(): Dealt {
    const [place] = this.table.deal('cards:wildcards', wildcards.items, 1);
    return { item: wildcards.items[place!]!, pack: wildcards };
  }
  /** Fills the table up to two, without anything they still have or have just had. */
  private pickNext(old: Dealt[] = []) {
    const taken = new Set(
      [...old, ...this.kept, ...this.cards, ...(this.now ? [this.now] : [])].map((c) => textOf(c.item)),
    );
    let wild = false;
    if (this.cards.length < 2) {
      const may = !this.wildLast && !this.cards.some((c) => c.pack === wildcards);
      this.wildLast = wild = may && this.table.random() >= 1 - WILD_CHANCE;
    }
    while (this.cards.length < 2) {
      const card = wild ? this.dealWild() : this.choice.deal(1)[0]!;
      const text = textOf(card.item);
      if (taken.has(text)) continue;
      taken.add(text);
      this.cards.splice(this.gap, 0, card);
      wild = false;
    }
    this.gap = 0;
    this.go('pick');
  }
}
