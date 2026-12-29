/** Somebody else's voice. Browsers only allow sound after a click or a key, so after a reload it may have to wait. */
export class RemoteSound {
  private audio = new Audio();
  private waiting = new AbortController();

  play(track: MediaStreamTrack) {
    this.audio.srcObject = new MediaStream([track]);
    this.audio.play().catch(() => {
      const again = () => {
        this.waiting.abort();
        this.waiting = new AbortController();
        void this.audio.play().catch(() => undefined);
      };
      for (const type of ['pointerdown', 'keydown']) addEventListener(type, again, { signal: this.waiting.signal });
    });
  }
  stop() {
    this.waiting.abort();
    this.audio.pause();
    this.audio.srcObject = null;
  }
}
