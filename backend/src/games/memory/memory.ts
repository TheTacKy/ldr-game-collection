import { isPaused, shuffled, tellEveryone, type Game, type Table } from '../game.js';
import { PICTURES, WORDS, type Face } from './faces.js';

const PAIRS = 12;
/** Long enough to remember two cards that don't match. */
export const LOOK_MS = 1800;
interface Card {
  face: Face;
  /** Who found this pair. */
  by: string | null;
}

/** Turn over two cards. A pair is yours, and you go again. */
export class MemoryMatch implements Game {
  private kind: 'pictures' | 'words' | null = null;
  private cards: Card[] = [];
  /** Turned over right now. */
  private up: number[] = [];
  private turn: string;
  private hiding: (() => void) | null = null;

  constructor(private table: Table) {
    const players = table.players();
    this.turn = players[Math.floor(table.random() * players.length)]!.id;
  }

  stateFor() {
    const { kind, cards, up, turn } = this;
    const phase = !kind ? 'choose' : cards.every((c) => c.by) ? 'over' : 'play';
    // A face is only ever sent once it's showing.
    const shown = cards.map(({ face, by }, i) => ({ face: by || up.includes(i) ? face : null, by }));
    return { type: 'state', phase, kind, cards: shown, up, turn };
  }

  playerChanged(_: string, how: 'back' | 'away' | 'left') {
    if (how === 'away') {
      this.hiding?.();
      this.hiding = null;
    } else this.hideSoon();
  }

  receive(from: string, { type, kind, card }: Record<string, unknown>) {
    if (isPaused(this.table)) return;
    if (type === 'choose' && !this.kind && (kind === 'pictures' || kind === 'words')) {
      const faces = kind === 'pictures' ? PICTURES : WORDS;
      const chosen = Array.from({ length: PAIRS }, () => faces[this.table.draw(`memory-${kind}`, faces.length)]!);
      this.kind = kind;
      this.cards = shuffled(
        chosen.flatMap((face) => [face, face]),
        this.table.random,
      ).map((face) => ({ face, by: null }));
    } else if (type === 'again' && this.kind && this.cards.every((c) => c.by)) {
      Object.assign(this, { kind: null, cards: [], up: [] });
    } else if (type === 'turn' && from === this.turn && this.up.length < 2) {
      const index = card as number;
      // Names such as '0' or '__proto__' would find something too, and be written to.
      if (!Number.isInteger(index) || !this.cards[index] || this.cards[index].by || this.up.includes(index)) return;
      this.up.push(index);
      const [first, second] = this.up.map((i) => this.cards[i]!);
      if (second && first!.face === second.face) {
        first!.by = second.by = from;
        this.up = [];
      }
      this.hideSoon();
    } else return;
    tellEveryone(this.table, this);
  }

  /** Turns two cards that don't match back over, once both people have had a look. */
  private hideSoon() {
    if (this.up.length < 2 || this.hiding || isPaused(this.table)) return;
    this.hiding = this.table.later(LOOK_MS, () => {
      this.hiding = null;
      this.up = [];
      this.turn = this.table.players().find((p) => p.id !== this.turn)?.id ?? this.turn;
      tellEveryone(this.table, this);
    });
  }
}
