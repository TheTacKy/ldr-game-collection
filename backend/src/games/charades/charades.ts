import { isPaused, tellEveryone, type Table } from '../game.js';
import { CASUAL, EACH, PromptTurns, SPEED } from '../turns/turns.js';
import { PACKS } from './packs/index.js';

/** Seconds that a clock for each prompt or person can be set to. */
const LENGTHS = [30, 60, 90];

/** Act it out without saying it. */
export class Charades extends PromptTurns {
  /** Who has said yes to recording the acting. The recording itself never comes here. */
  private replays = new Set<string>();

  constructor(table: Table) {
    super(table, 'charades', PACKS, [{ ...CASUAL, lengths: LENGTHS }, SPEED, { ...EACH, lengths: LENGTHS }]);
  }

  override stateFor(id: string): object {
    const mine = this.replays.has(id);
    const theyAsked = this.table.players().some((p) => p.id !== id && this.replays.has(p.id));
    return { ...super.stateFor(id), replays: { mine, both: mine && theyAsked, theyAsked } };
  }

  /** As well as what every such game takes: `replays`, with whether they want them `on`, at any time. */
  override receive(from: string, message: Record<string, unknown>) {
    if (message.type !== 'replays') return super.receive(from, message);
    const { on } = message;
    if (typeof on !== 'boolean' || on === this.replays.has(from)) return;
    // A no always counts, even while the other person is away.
    if (on && isPaused(this.table)) return;
    if (on) this.replays.add(from);
    // It ends both, so that recording never starts again without asking them both again.
    else this.replays.clear();
    tellEveryone(this.table, this);
  }
}
