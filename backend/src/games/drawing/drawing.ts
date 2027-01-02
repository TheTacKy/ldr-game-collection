import { isPaused, tellEveryone, type Table } from '../game.js';
import { CASUAL, PromptTurns, SPEED } from '../turns/turns.js';
import { Album } from './album.js';
import { BothAtOnce } from './both.js';
import { FinishMine } from './finish.js';
import { PACKS } from './packs/index.js';
import { isMark, Page, shown } from './page.js';
import type { DrawTogether } from './together.js';

/** Draw it, while the other person guesses out loud. Or both draw at once, which is handed over to `together`. */
export class DrawAndGuess extends PromptTurns {
  private page = new Page();
  private album = new Album();
  private together: DrawTogether | null = null;
  /** The last turn of the ways to draw together, so that the next game starts after it. */
  private lastTurn = 0;

  constructor(table: Table) {
    super(table, 'drawing', PACKS, [CASUAL, SPEED], ['both', 'finish']);
  }

  override stateFor(id: string): object {
    if (this.together) return { ...this.together.stateFor(id), choice: this.choice.stateFor(id) };
    const state = this.turns(id);
    return {
      ...state,
      strokes: this.page.strokes,
      undone: this.page.undone,
      ...(this.isOver && { drawings: this.album.all, fresh: state.done }),
    };
  }

  override playerChanged(id: string, how: 'back' | 'away' | 'left') {
    if (this.together) this.together.playerChanged(id, how);
    else super.playerChanged(id, how);
  }

  override receive(from: string, message: Record<string, unknown>) {
    const { together } = this;
    if (together) {
      if (message.type !== 'again' || !together.isOver || isPaused(this.table)) return together.receive(from, message);
      this.lastTurn = together.turn;
      this.together = null;
      return tellEveryone(this.table, this);
    }
    if (isMark(message.type)) {
      // Lines still count while the other person is away, as they may have been on their way already.
      const mark = this.isPlaying(from, message.turn) && this.page.take(message);
      if (mark) this.table.sendOthers(from, { ...mark, turn: message.turn });
      return;
    }
    if (message.type === 'begin' && (message.way === 'both' || message.way === 'finish')) return this.begin(message);
    super.receive(from, message);
  }

  private begin({ way, picked }: Record<string, unknown>) {
    if (isPaused(this.table) || this.turns('').phase !== 'choose' || picked !== this.choice.picked) return;
    const { table, album, choice, lastTurn } = this;
    this.together =
      way === 'both' ? new BothAtOnce(table, album, lastTurn + 1, choice) : new FinishMine(table, album, lastTurn + 1);
    tellEveryone(table, this);
  }

  protected override onPrompt() {
    this.page = new Page();
  }
  protected override onDone() {
    const { prompt, performer, got } = this.turns('').last!;
    this.album.add({ prompt, by: performer, got, strokes: shown(this.page.strokes) });
    this.page = new Page();
  }
  protected override onTakenBack(ago: number) {
    this.album.missed(ago);
  }

  /** The turn-taking game as it stands, without the drawings. */
  private turns(id: string) {
    return super.stateFor(id) as {
      phase: string;
      done: number;
      last: { prompt: string; performer: string; got: boolean } | null;
    };
  }
}
