import { Choice } from '../packs/choice.js';
import type { Table } from '../game.js';
import { PACKS } from './packs/index.js';
import type { Idea } from './packs/idea.js';

interface Dealt {
  /** Whether each of them has a different one, which the other mustn't see before the photo. */
  half: boolean;
  /** By person. */
  cues: Record<string, string>;
}

/** What to act out in each photo of one round. */
export class Ideas {
  readonly choice: Choice<Idea>;
  /** Whether they want any. */
  on = true;
  private dealt: Dealt[] = [];

  constructor(private table: Table) {
    this.choice = new Choice(table, 'photobooth', PACKS);
  }

  deal(photos: number, [one, other]: readonly string[]) {
    this.dealt = (this.on ? this.choice.deal(photos) : []).map(({ item }) => {
      if (typeof item === 'string') return { half: false, cues: { [one!]: item, [other!]: item } };
      const [first, second] = this.table.random() < 0.5 ? [one!, other!] : [other!, one!];
      return { half: true, cues: { [first]: item.cues[0], [second]: item.cues[1] } };
    });
  }
  forget() {
    this.dealt = [];
  }
  /** Everything one person has to act out. Never the other's half. */
  forPerson(id: string) {
    return this.dealt.map(({ half, cues }) => ({ text: cues[id]!, half }));
  }
  /** Both halves, for the first `taken` photos only. */
  halves(taken: number) {
    return this.dealt.flatMap(({ half, cues }, photo) => (half && photo < taken ? [{ photo, cues }] : []));
  }
}
