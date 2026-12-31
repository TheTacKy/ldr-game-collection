import { shuffled, type Table } from '../game.js';
import { groupOf, type Group, type Question, type QuizPack } from './question.js';

/** The questions of one game. None comes twice, even when somebody skips a lot. */
export class Deck {
  private asked = new Set<string>();
  /** Packs that are still to get a turn, so that a big pack doesn't crowd out the others. */
  private turns: string[] = [];

  constructor(
    private table: Table,
    private packs: readonly QuizPack[],
  ) {}

  /** How many are left of each kind. */
  get left(): Record<Group, number> {
    const count = (group: Group) => this.packs.reduce((sum, pack) => sum + this.of(pack, group).length, 0);
    return { tap: count('tap'), write: count('write'), likely: count('likely') };
  }

  /** One at a time, so that nobody's account remembers questions they never got to. */
  next(group: Group): { question: Question; pack: string } | null {
    const able = this.packs.filter((pack) => this.of(pack, group).length);
    if (!able.length) return null;
    const waiting = () => this.turns.findIndex((id) => able.some((p) => p.id === id));
    if (waiting() < 0)
      this.turns.push(
        ...shuffled(
          able.map((p) => p.id),
          this.table.random,
        ),
      );
    const [id] = this.turns.splice(waiting(), 1);
    const pack = able.find((p) => p.id === id)!,
      questions = this.of(pack, group);
    // A list for each kind, because running out of one mustn't bring back the others.
    const [at] = this.table.deal(
      `quiz:${pack.id}:${group}`,
      questions.map((q) => q.id),
      1,
    );
    const question = questions[at!]!;
    this.asked.add(question.id);
    return { question, pack: pack.name };
  }

  private of(pack: QuizPack, group: Group) {
    return pack.items.filter((q) => groupOf(q) === group && !this.asked.has(q.id));
  }
}
