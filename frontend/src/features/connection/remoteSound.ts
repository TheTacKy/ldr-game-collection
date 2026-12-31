/** What browsers may count as asking for sound. A finger only counts once it lifts. */
const PRESSES = ['pointerdown', 'pointerup', 'keydown'];

/** Somebody else's voice. Browsers only allow sound after a click or a key, so after a reload it may have to wait. */
export class RemoteSound {
  private audio = new Audio();
  private waiting: AbortController | null = null;
  private stopped = false;

  constructor(private onBlocked: (blocked: boolean) => void) {}

  play(track: MediaStreamTrack) {
    this.audio.srcObject = new MediaStream([track]);
    this.start();
  }
  stop() {
    this.stopped = true;
    this.waiting?.abort();
    this.audio.pause();
    this.audio.srcObject = null;
  }

  private start = () => {
    this.audio.play().then(
      () => {
        if (!this.waiting || this.stopped) return;
        this.waiting.abort();
        this.waiting = null;
        this.onBlocked(false);
      },
      () => {
        // Not every press counts, such as Escape, so keep listening until one does.
        if (this.waiting || this.stopped) return;
        this.waiting = new AbortController();
        for (const type of PRESSES) addEventListener(type, this.start, { signal: this.waiting.signal });
        this.onBlocked(true);
      },
    );
  };
}
