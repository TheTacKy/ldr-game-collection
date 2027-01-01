import { isPaused, tellEveryone, type Table } from '../game.js';
import { CASUAL, EACH, PromptTurns, SPEED } from '../turns/turns.js';
import { PACKS } from './packs/index.js';

/** Seconds that a clock for each prompt or person can be set to. */
const LENGTHS = [30, 60, 90];

/** Act it out without saying it. */
export class Charades extends PromptTurns {
  /** Who has said yes to recording the acting. The recording itself never comes here. */
  private replays = new Set<string>();
  /** Whose page may still be recording, because it hasn't confirmed that the other person said no. */
  private unheard = new Set<string>();

  /** A no has ended replays for both, and nobody has asked for them since. */
  private ended = false;

  constructor(table: Table) {
    super(table, 'charades', PACKS, [{ ...CASUAL, lengths: LENGTHS }, SPEED, { ...EACH, lengths: LENGTHS }]);
  }

  override stateFor(id: string): object {
    const mine = this.replays.has(id);
    const other = this.table.players().find((p) => p.id !== id)?.id ?? '';
    const theyAsked = this.replays.has(other);
    const replays = {
      mine,
      both: mine && theyAsked,
      theyAsked,
      hear: this.unheard.has(id),
      waiting: this.unheard.has(other),
      ended: this.ended,
    };
    return { ...super.stateFor(id), replays };
  }

  /**
   * As well as what every such game takes: `replays`, at any time. It has whether they want them `on`, or `heard` once
   * their page has stopped and let go of its clips after a no.
   */
  override receive(from: string, message: Record<string, unknown>) {
    if (message.type !== 'replays') return super.receive(from, message);
    const { on, heard } = message;
    if (heard === true) {
      if (this.unheard.delete(from)) tellEveryone(this.table, this);
      return;
    }
    if (typeof on !== 'boolean' || on === this.replays.has(from)) return;
    // A no always counts, even while the other person is away.
    if (on && isPaused(this.table)) return;
    this.ended = !on && (this.ended || this.replays.size > 1);
    if (on) this.replays.add(from);
    else {
      const other = this.table.players().find((p) => p.id !== from);
      if (other && this.replays.has(other.id)) this.unheard.add(other.id);
      // It ends both, so that recording never starts again without asking them both again.
      this.replays.clear();
    }
    tellEveryone(this.table, this);
  }
}
