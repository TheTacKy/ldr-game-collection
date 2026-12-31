import type { Table } from '../game.js';
import type { Album } from './album.js';
import type { Stroke } from './page.js';
import { DrawTogether, type Step } from './together.js';

export const FINISH_ROUNDS = 3;
export const FINISH_STEPS: readonly Step[] = [
  { phase: 'squiggle', ms: 20_000 },
  { phase: 'draw', ms: 90_000 },
];

/** Each draws a squiggle, they swap, and each turns the other's into something. */
export class FinishMine extends DrawTogether {
  private squiggles: Record<string, readonly Stroke[]> = {};

  constructor(table: Table, album: Album, turn: number) {
    super(table, album, 'finish', FINISH_STEPS, FINISH_ROUNDS, turn);
  }
  protected onStep(phase: Step['phase'], drawn: Record<string, readonly Stroke[]>, album: Album) {
    if (phase === 'squiggle') this.squiggles = drawn;
    else
      for (const { id } of this.table.players())
        album.add({ prompt: null, by: id, strokes: drawn[id] ?? [], from: this.givenTo(id) });
  }
  protected extras(id: string, phase: Step['phase']) {
    return phase === 'draw' ? { given: this.givenTo(id).strokes } : {};
  }
  private givenTo(id: string) {
    const by = this.table.players().find((p) => p.id !== id)?.id ?? id;
    return { by, strokes: this.squiggles[by] ?? [] };
  }
}
