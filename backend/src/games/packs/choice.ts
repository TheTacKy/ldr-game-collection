import { shuffled, type Table } from '../game.js';
import { keyOf, type Pack } from './pack.js';

export const MIX = 'mix';

/** Which packs two people play with. Either can tick any, and personal ones only count once both have. */
export class Choice<Item extends string | { id: string }> {
  /** Everyday and extra packs, for both. Mix stands for all the everyday ones. */
  private ticks = new Set<string>([MIX]);
  private yes = new Map<string, Set<string>>();
  /** Packs that are still to get a turn, so that a big pack doesn't crowd out the others. */
  private turns: string[] = [];

  constructor(
    private table: Table,
    /** Whose packs these are, so that two games can have a pack with the same id. */
    private game: string,
    private packs: readonly Pack<Item>[],
  ) {}

  /** The packs being played with. */
  get on(): Pack<Item>[] {
    return this.packs.filter(({ id, kind }) =>
      kind === 'personal' ? this.agreed(id) : this.ticks.has(id) || (kind === 'everyday' && this.ticks.has(MIX)),
    );
  }

  /** What one person may know: their own yes to a personal pack, but not that the other hasn't said it. */
  stateFor(person: string) {
    return {
      packs: this.packs.map(({ id, name, about, kind }) => ({ id, name, about, kind })),
      ticked: [
        ...this.ticks,
        ...this.packs.filter((p) => p.kind === 'personal' && this.yes.get(p.id)?.has(person)).map((p) => p.id),
      ],
      /** Goes back with whatever starts a game, so that nobody starts something they haven't seen. */
      picked: this.picked,
    };
  }
  get picked(): string {
    return this.on.map((p) => p.id).join(' ');
  }

  /** `{ type: 'pack', id, on }`. Returns whether that changed anything. */
  receive(from: string, { type, id, on }: Record<string, unknown>): boolean {
    if (type !== 'pack' || typeof id !== 'string' || typeof on !== 'boolean') return false;
    const pack = this.packs.find((p) => p.id === id);
    if (!pack && id !== MIX) return false;
    if (pack?.kind === 'personal') {
      const yes = this.yes.get(id) ?? new Set();
      if (yes.has(from) === on) return false;
      if (on) yes.add(from);
      else yes.delete(from);
      this.yes.set(id, yes);
    } else {
      if (this.ticks.has(id) === on) return false;
      if (on) {
        // Mix already has every everyday pack, so it's either that or some of them.
        if (id === MIX) this.packs.forEach((p) => p.kind === 'everyday' && this.ticks.delete(p.id));
        else if (pack!.kind === 'everyday') this.ticks.delete(MIX);
        this.ticks.add(id);
      } else this.ticks.delete(id);
    }
    if (!this.on.length) this.ticks.add(MIX);
    this.turns = [];
    return true;
  }

  /** Different items from the chosen packs, each pack in turn. Fewer only if there aren't that many. */
  deal(count: number): { item: Item; pack: Pack<Item> }[] {
    const packs = this.on,
      wanted = new Map<string, number>(),
      order: string[] = [];
    const most = Math.min(
      count,
      packs.reduce((sum, p) => sum + p.items.length, 0),
    );
    while (order.length < most) {
      if (!this.turns.length)
        this.turns = shuffled(
          packs.map((p) => p.id),
          this.table.random,
        );
      const id = this.turns.pop()!,
        had = wanted.get(id) ?? 0;
      if (had === packs.find((p) => p.id === id)!.items.length) continue;
      wanted.set(id, had + 1);
      order.push(id);
    }
    const dealt = new Map(
      packs.map(({ id, items }) => [
        id,
        this.table.deal(`${this.game}:${id}`, items.map(keyOf), wanted.get(id) ?? 0).map((i) => items[i]!),
      ]),
    );
    return order.map((id) => ({ item: dealt.get(id)!.shift()!, pack: packs.find((p) => p.id === id)! }));
  }

  private agreed(id: string) {
    const yes = this.yes.get(id);
    return !!yes && this.table.players().every((p) => yes.has(p.id));
  }
}
