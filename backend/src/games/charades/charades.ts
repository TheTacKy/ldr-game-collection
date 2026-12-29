import type { Table } from '../game.js';
import { PromptTurns } from '../turns/turns.js';
import { PROMPTS } from './prompts.js';

/** Act it out without saying it. */
export class Charades extends PromptTurns {
  constructor(table: Table) {
    super(table, 'charades', PROMPTS);
  }
}
