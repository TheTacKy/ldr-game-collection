import type { Table } from '../game.js';
import type { Choice } from '../packs/choice.js';
import type { Album } from './album.js';
import type { Stroke } from './page.js';
import { DrawTogether, type Step } from './together.js';

export const BOTH_ROUNDS = 4;
export const BOTH_STEPS: readonly Step[] = [{ phase: 'draw', ms: 90_000 }];

/** The same prompt for both. Nobody guesses or judges: it's for seeing how differently it turns out. */
export class BothAtOnce extends DrawTogether {
  private prompt = '';
  private pack = '';

  constructor(
    table: Table,
    album: Album,
    turn: number,
    private choice: Choice<string>,
  ) {
    super(table, album, 'both', BOTH_STEPS, BOTH_ROUNDS, turn);
  }
  protected override onRound() {
    const { item, pack } = this.choice.deal(1)[0]!;
    this.prompt = item;
    this.pack = pack.name;
  }
  protected onStep(_: string, drawn: Record<string, readonly Stroke[]>, album: Album) {
    for (const { id } of this.table.players()) album.add({ prompt: this.prompt, by: id, strokes: drawn[id] ?? [] });
  }
  protected extras() {
    return { prompt: this.prompt, pack: this.pack };
  }
}
