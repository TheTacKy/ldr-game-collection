import type { Table } from '../game.js';
import { CASUAL, EACH, PromptTurns, SPEED } from '../turns/turns.js';
import { PACKS } from './packs/index.js';

/** Act it out without saying it. */
export class Charades extends PromptTurns {
  constructor(table: Table) {
    super(table, 'charades', PACKS, [CASUAL, SPEED, EACH]);
  }
}
