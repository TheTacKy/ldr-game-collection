import { isPaused, shuffled, tellEveryone, type Game, type Table } from '../game.js';
import { Choice } from '../packs/choice.js';
import { PACKS } from './packs/index.js';
import type { Face, Pair } from './pairs.js';

/** Long enough to read and remember two cards that don't match. */
export const LOOK_MS = 2000;
/** `target` is how many misses to stay under together. People who forget now and then manage it about two times in three. */
export const SIZES = {
  quick: { pairs: 8, target: 8 },
  evening: { pairs: 12, target: 14 },
  long: { pairs: 20, target: 30 },
} as const;
type Size = keyof typeof SIZES;
type Way = 'turns' | 'together';
const isSize = (value: unknown): value is Size => typeof value === 'string' && Object.hasOwn(SIZES, value);
const isWay = (value: unknown): value is Way => value === 'turns' || value === 'together';

interface Card {
  face: Face;
  /** Which pair it's from. Never sent. */
  pair: number;
  /** Whether its other half is the same card. */
  twin: boolean;
  /** Who found this pair. */
  by: string | null;
}

/** Turn over two cards that belong together: against each other, or as a team that tries not to miss too often. */
export class MemoryMatch implements Game {
  private choice: Choice<Pair>;
  private size: Size = 'evening';
  private way: Way = 'turns';
  private phase: 'choose' | 'play' | 'keep' | 'over' = 'choose';
  /** Goes up after every two cards and every stage, so that a late press can't count for the next one. */
  private step = 0;
  private cards: Card[] = [];
  /** Turned over right now. */
  private up: number[] = [];
  /** The pair that was just found. */
  private last: number[] = [];
  /** Who has had their look at two cards that don't match. */
  private seen: string[] = [];
  /** The cards a hint lights up, until the next one is turned. */
  private hinted: number[] = [];
  /** Who has had their hint in this game. */
  private helped = new Set<string>();
  private turn: string;
  private misses = 0;
  /** The card each person keeps at the end. */
  private kept = new Map<string, number>();
  private hiding: (() => void) | null = null;

  constructor(private table: Table) {
    this.choice = new Choice(table, 'memory', PACKS);
    const players = table.players();
    this.turn = players[Math.floor(table.random() * players.length)]!.id;
  }

  stateFor(id: string) {
    const { phase, step, size, way, cards, up, last, turn, misses, kept } = this;
    const face = ({ face: { id, name }, twin }: Card) => ({ id, name, twin });
    const over = phase === 'over';
    return {
      type: 'state',
      phase,
      step,
      choice: this.choice.stateFor(id),
      size,
      way,
      pairs: SIZES[size].pairs,
      target: SIZES[size].target,
      // A face is only ever sent once it's showing.
      cards: cards.map((card, i) => ({ face: card.by || up.includes(i) ? face(card) : null, by: card.by })),
      up,
      last,
      turn,
      misses,
      seen: this.seen,
      hints: Object.fromEntries(this.table.players().map((p) => [p.id, this.helped.has(p.id) ? 0 : 1])),
      hinted: this.hinted,
      mine: kept.get(id) ?? null,
      theyKept: [...kept.keys()].some((k) => k !== id),
      kept: over ? this.table.players().map((p) => ({ id: p.id, face: face(cards[kept.get(p.id)!]!) })) : [],
      fit: over ? this.fit() : null,
    };
  }

  playerChanged(_: string, how: 'back' | 'away' | 'left') {
    if (how === 'away') {
      this.hiding?.();
      this.hiding = null;
    } else this.hideSoon();
  }

  /**
   * `pack` ticks one and `set` changes the size or the way. `begin` starts with what they saw, also after a game.
   * `turn` and `keep` name a card,
   * `seen` puts two wrong cards back once you both have, `hint` asks for help, and `change` goes back to the
   * choices. All but the first two come with `step`.
   */
  receive(from: string, message: Record<string, unknown>) {
    if (isPaused(this.table) || !this.take(from, message)) return;
    tellEveryone(this.table, this);
  }

  private take(from: string, message: Record<string, unknown>): boolean {
    const { type, step, size, way, picked } = message,
      { phase } = this;
    const between = phase === 'choose' || phase === 'over';
    if (phase === 'choose' && type === 'pack') return this.choice.receive(from, message);
    if (phase === 'choose' && type === 'set') {
      if (isSize(size)) this.size = size;
      if (isWay(way)) this.way = way;
      return isSize(size) || isWay(way);
    }
    if (step !== this.step) return false;
    if (type === 'begin' && between) {
      if (size !== this.size || way !== this.way || picked !== this.choice.picked) return false;
      this.deal();
    } else if (type === 'change' && phase === 'over') this.clear('choose');
    else if (type === 'turn' && phase === 'play') return this.turnOver(from, message.card);
    else if (type === 'seen' && phase === 'play') return this.look(from);
    else if (type === 'hint' && phase === 'play') return this.hint(from);
    else if (type === 'keep' && phase === 'keep') return this.keep(from, message.card);
    else return false;
    return true;
  }

  private clear(phase: 'choose' | 'play') {
    Object.assign(this, { phase, cards: [], up: [], last: [], misses: 0, kept: new Map() });
    Object.assign(this, { seen: [], hinted: [], helped: new Set() });
    this.step++;
  }

  private deal() {
    this.clear('play');
    const pairs = this.choice.deal(SIZES[this.size].pairs).map((d) => d.item);
    this.cards = shuffled(
      pairs.flatMap(({ faces }, pair) =>
        faces.map((face): Card => ({ face, pair, twin: faces[0] === faces[1], by: null })),
      ),
      this.table.random,
    );
  }

  /** The place of a card. Names such as '0' or '__proto__' would find something too, and be written to. */
  private placeOf(card: unknown): number | null {
    return Number.isInteger(card) && this.cards[card as number] ? (card as number) : null;
  }

  private turnOver(from: string, card: unknown): boolean {
    const { up, cards, way } = this,
      place = this.placeOf(card);
    if (from !== this.turn || up.length > 1 || place === null || cards[place]!.by || up.includes(place)) return false;
    up.push(place);
    this.last = [];
    this.hinted = [];
    if (up.length === 1) {
      if (way === 'together') this.swap();
      return true;
    }
    const [first, second] = up.map((i) => cards[i]!) as [Card, Card];
    if (first.pair !== second.pair) {
      this.misses++;
      this.hideSoon();
      return true;
    }
    // Whoever turned the second card goes on: in a team, that means they begin the next pair.
    first.by = second.by = from;
    this.last = up;
    this.up = [];
    this.step++;
    if (cards.every((c) => c.by)) this.phase = 'keep';
    return true;
  }

  /** Once both have said they've seen two wrong cards, there's no need to wait. */
  private look(from: string): boolean {
    if (this.up.length < 2 || this.seen.includes(from)) return false;
    this.seen.push(from);
    if (this.table.players().every((p) => this.seen.includes(p.id))) this.hide();
    return true;
  }

  /** Lights the other half of the card that's up, and one more, in the order they lie so that neither stands out. */
  private hint(from: string): boolean {
    const { up, cards } = this;
    if (from !== this.turn || up.length !== 1 || this.helped.has(from)) return false;
    const down = [...cards.keys()].filter((i) => i !== up[0] && !cards[i]!.by);
    const partner = down.find((i) => cards[i]!.pair === cards[up[0]!]!.pair)!;
    const others = down.filter((i) => i !== partner);
    // With only the partner left face down, there's nothing to choose between.
    if (!others.length) return false;
    const other = others[Math.floor(this.table.random() * others.length)]!;
    this.hinted = [partner, other].sort((a, b) => a - b);
    this.helped.add(from);
    return true;
  }

  /** They can change their mind until both have picked. */
  private keep(from: string, card: unknown): boolean {
    const place = this.placeOf(card);
    if (place === null) return false;
    this.kept.set(from, place);
    if (this.table.players().every((p) => this.kept.has(p.id))) {
      this.phase = 'over';
      this.step++;
    }
    return true;
  }

  /** Whether they kept the same card, or two that belong together. */
  private fit(): 'same' | 'partners' | null {
    const [a, b] = this.table.players().map((p) => this.cards[this.kept.get(p.id)!]!);
    if (!a || !b || a.pair !== b.pair) return null;
    return a.face === b.face ? 'same' : 'partners';
  }

  private swap() {
    this.turn = this.table.players().find((p) => p.id !== this.turn)?.id ?? this.turn;
  }

  /** Turns two cards that don't match back over, once both people have had a look. */
  private hideSoon() {
    if (this.up.length < 2 || this.hiding || isPaused(this.table)) return;
    this.hiding = this.table.later(LOOK_MS, () => {
      this.hide();
      tellEveryone(this.table, this);
    });
  }

  private hide() {
    this.hiding?.();
    this.hiding = null;
    this.up = [];
    this.seen = [];
    this.step++;
    if (this.way === 'turns') this.swap();
  }
}
