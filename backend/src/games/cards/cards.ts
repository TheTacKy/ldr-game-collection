import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { PROMPTS } from './prompts.js';

/** One light question at a time, answered out loud. */
export class QuestionCards implements Game {
  private number = 0;
  private prompt = '';

  constructor(private table: Table) {
    this.next();
  }
  stateFor() {
    return { type: 'state', prompt: this.prompt, number: this.number };
  }
  playerChanged() {}
  receive(_: string, { type, number }: Record<string, unknown>) {
    // `number` is the card they were looking at, so pressing at the same time skips nothing.
    if (type !== 'next' || number !== this.number || isPaused(this.table)) return;
    this.next();
    tellEveryone(this.table, this);
  }
  private next() {
    this.prompt = PROMPTS[this.table.draw('cards', PROMPTS.length)]!;
    this.number++;
  }
}
