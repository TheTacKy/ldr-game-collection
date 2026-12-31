/** What one person has seen before, on other evenings. */
export interface Recall {
  /** How often each item of a list has come up for them, by its key. */
  seen(list: string): { get(key: string): number | undefined };
  add(list: string, keys: readonly string[]): void;
}

/**
 * Deals from lists. Nothing comes back in the same room until its list has run out, and what people have seen on
 * other evenings comes up less often the more they have seen it.
 */
export class Dealer {
  private used = new Map<string, Set<string>>();
  constructor(private random: () => number) {}

  /** The places in `keys` of `count` different ones. */
  deal(list: string, keys: readonly string[], count: number, people: readonly Recall[]): number[] {
    if (count < 1) return [];
    const seen = people.map((p) => p.seen(list));
    const weight = (key: string) => 1 / (1 + seen.reduce((sum, mine) => sum + (mine.get(key) ?? 0), 0)) ** 2;
    const used = this.used.get(list) ?? new Set<string>();
    this.used.set(list, used);
    const dealt: number[] = [];
    while (dealt.length < Math.min(count, keys.length)) {
      const left = keys.flatMap((_, i) => (dealt.includes(i) ? [] : [i]));
      let fresh = left.filter((i) => !used.has(keys[i]!));
      if (!fresh.length) {
        used.clear();
        dealt.forEach((i) => used.add(keys[i]!));
        fresh = left;
      }
      const weights = fresh.map((i) => weight(keys[i]!));
      let at = this.random() * weights.reduce((a, b) => a + b, 0);
      const chosen = fresh[weights.findIndex((w) => (at -= w) < 0)] ?? fresh.at(-1)!;
      dealt.push(chosen);
      used.add(keys[chosen]!);
    }
    const names = dealt.map((i) => keys[i]!);
    people.forEach((p) => p.add(list, names));
    return dealt;
  }
}
