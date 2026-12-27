/** Counts requests per visitor, so one of them can't use up every room. */
export class Limiter {
  private counts = new Map<string, number>();
  private since = 0;
  constructor(
    private max: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  allows(visitor: string): boolean {
    // Everybody starts again together, which also keeps the list short.
    if (this.now() - this.since >= this.windowMs) {
      this.counts.clear();
      this.since = this.now();
    }
    const count = (this.counts.get(visitor) ?? 0) + 1;
    this.counts.set(visitor, count);
    return count <= this.max;
  }
}
