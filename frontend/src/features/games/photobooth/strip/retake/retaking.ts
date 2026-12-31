import type { SharedRoom } from '../../../../room/useRoom';
import type { Booth, Start } from '../../messages';

interface Events {
  play: SharedRoom['play'];
  /** Back to the photos: with the new one if both have it, or else a word about why not. */
  onEnd: (notice: string, photo?: { index: number; blob: Blob }) => void;
}

/** Taking one photo again. The old one stays until both devices have the new one. */
export class Retaking {
  private going: { start: Start; blob: Blob | null } | null = null;
  /** What we asked for and when, until there's an answer. */
  private asked: { index: number; round: number } | null = null;

  constructor(private events: Events) {}

  begin(start: Start) {
    this.asked = null;
    this.going = { start, blob: null };
  }
  /** The new photo is ready here. Returns whether that's what was being taken, instead of a whole set. */
  taken(blob: Blob) {
    if (!this.going) return false;
    this.going.blob = blob;
    this.events.play({ type: 'retakeDone', round: this.going.start.round });
    return true;
  }
  /** Returns whether there was a retake to stop. */
  stop(why = '') {
    if (!this.going) return false;
    this.going = null;
    this.events.onEnd(why);
    return true;
  }
  /** Stops it for both. */
  quit(why = '') {
    if (this.going) this.events.play({ type: 'stop', round: this.going.start.round });
    return this.stop(why);
  }
  /** Takes back what we asked for. */
  withdraw(round: number, index: number) {
    this.asked = null;
    this.events.play({ type: 'retakeNo', round, index });
  }
  /** Compares how things stand with before. Returns which photo the other one doesn't want to take again, if they just said so. */
  heard({ retake, retaken, round }: Booth, me: string): number | null {
    const { going, asked } = this;
    if (going?.blob && retaken === going.start.round) {
      this.going = null;
      this.events.onEnd('', { index: going.start.only!, blob: going.blob });
    }
    this.asked = retake?.by === me ? { index: retake.index, round } : null;
    return asked && !retake && asked.round === round ? asked.index : null;
  }
}
