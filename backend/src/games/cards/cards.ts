import { Choice } from '../packs/choice.js';
import type { Pack } from '../packs/pack.js';
import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { CLOSING, PACKS, textOf, type Card } from './packs/index.js';

export const MOST_KEPT = 10;
interface Dealt {
  item: Card;
  pack: Pack<Card>;
}
const show = ({ item, pack }: Dealt) => ({
  text: textOf(item),
  pack: pack.name,
  sides: typeof item === 'string' ? null : item.sides,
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
      picking = phase === 'pick';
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
    };
  }
  playerChanged() {}

  /**
   * `pack` ticks one and `begin` deals, with the packs they saw. The rest come with `turn`: `take` and `bring` (with
   * `pick`) choose from the table or the kept ones, `side` (with `pick`) answers a “this or that”, and then `next`,
   * `skip` or `keep`. `change` goes back to the packs. `last`, `finish` and `resume` are for the end.
   */
  receive(from: string, message: Record<string, unknown>) {
    if (isPaused(this.table) || !this.take(from, message)) return;
    tellEveryone(this.table, this);
  }

  private take(from: string, message: Record<string, unknown>): boolean {
    const { type, turn } = message,
      { phase, now } = this,
      pick = Number.isInteger(message.pick) ? (message.pick as number) : -1;
    if (phase === 'choose') {
      if (type !== 'begin') return this.choice.receive(from, message);
      if (message.picked !== this.choice.picked) return false;
      this.cards = this.cards.filter((c) => this.choice.on.includes(c.pack));
      this.pickNext();
      return true;
    }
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
      else if (from !== this.picker) return false;
      else if (type === 'skip') {
        const old = this.cards;
        this.cards = [];
        this.pickNext(old);
      } else {
        const card = type === 'take' ? this.cards[pick] : type === 'bring' ? this.usable[pick] : undefined;
        if (!card) return false;
        if (type === 'take') this.gap = pick;
        this.cards = this.cards.filter((c) => c !== card);
        this.kept = this.kept.filter((c) => c !== card);
        this.go('answer');
        this.now = card;
      }
      return true;
    }
    if (type === 'side') {
      if (typeof now!.item === 'string' || this.bothChose || !now!.item.sides[pick]) return false;
      this.sides.set(from, pick);
    } else if (type === 'next') {
      if (typeof now!.item !== 'string' && !this.bothChose) return false;
      this.swap();
      this.pickNext();
    } else if (this.bothChose) return false;
    else if (type === 'skip') this.pickNext();
    else if (type === 'keep' && this.kept.length < MOST_KEPT) {
      this.kept.push(now!);
      this.pickNext();
    } else return false;
    return true;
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
    this.sides.clear();
    this.turn++;
  }
  private swap() {
    this.picker = this.table.players().find((p) => p.id !== this.picker)?.id ?? this.picker;
  }
  /** Fills the table up to two, without anything they still have or have just had. */
  private pickNext(old: Dealt[] = []) {
    const taken = new Set(
      [...old, ...this.kept, ...this.cards, ...(this.now ? [this.now] : [])].map((c) => textOf(c.item)),
    );
    while (this.cards.length < 2) {
      const [card] = this.choice.deal(1);
      const text = textOf(card!.item);
      if (taken.has(text)) continue;
      taken.add(text);
      this.cards.splice(this.gap, 0, card!);
    }
    this.gap = 0;
    this.go('pick');
  }
}
