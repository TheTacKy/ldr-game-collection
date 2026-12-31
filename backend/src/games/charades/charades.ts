import type { Table } from '../game.js';
import { CASUAL, EACH, PromptTurns, SPEED } from '../turns/turns.js';
import { PACKS } from './packs/index.js';

/** Seconds that a clock for each prompt or person can be set to. */
const LENGTHS = [30, 60, 90];

/** Act it out without saying it. */
export class Charades extends PromptTurns {
  constructor(table: Table) {
    super(table, 'charades', PACKS, [{ ...CASUAL, lengths: LENGTHS }, SPEED, { ...EACH, lengths: LENGTHS }]);
  }
}
