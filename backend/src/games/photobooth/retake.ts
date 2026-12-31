import type { Table } from '../game.js';

/** Taking one photo of a set again. Both must want to, and the new photo only counts once both have it. */
export class Retake {
  /** What one of them would like, until the other has answered. */
  asked: { index: number; by: string } | null = null;
  /** The round of the last new photo that both of them have. */
  kept: number | null = null;
  /** Who has the new photo, while one is being taken. */
  private having: Set<string> | null = null;
  private cancel: (() => void) | null = null;

  constructor(private table: Table) {}

  get isGoing() {
    return this.having !== null;
  }
  /** Returns whether they now both want this one. Until it's settled, nobody can ask for another. */
  ask(from: string, index: number) {
    this.asked ??= { index, by: from };
    return this.asked.by !== from && this.asked.index === index;
  }
  /** `giveUp` runs if the photo hasn't reached both of them within `ms`. */
  begin(ms: number, giveUp: () => void) {
    this.end();
    this.having = new Set();
    this.cancel = this.table.later(ms, giveUp);
  }
  /** Somebody has the new photo. Returns whether both do. */
  has(from: string, round: number) {
    if (!this.having?.add(from) || this.having.size < 2) return false;
    this.end();
    this.kept = round;
    return true;
  }
  /** Forgets what was asked and what was being taken. */
  end() {
    this.asked = null;
    this.having = null;
    this.cancel?.();
  }
}
