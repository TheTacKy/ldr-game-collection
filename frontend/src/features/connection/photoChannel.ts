/** Sends whole photos over a data channel, which only takes small pieces. */
const PIECE = 16 * 1024;
const MAX_WAITING = 1024 * 1024;
const MAX_SIZE = 8 * 1024 * 1024;

export interface SentPhoto {
  round: number;
  index: number;
  blob: Blob;
}

export class PhotoChannel {
  private queue: Promise<void> = Promise.resolve();
  private coming: { round: number; index: number; size: number; got: number; parts: ArrayBuffer[] } | null = null;

  constructor(
    private channel: RTCDataChannel,
    onPhoto: (photo: SentPhoto) => void,
    onOpen: () => void,
  ) {
    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = MAX_WAITING / 4;
    channel.onopen = onOpen;
    channel.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      const photo = typeof data === 'string' ? this.begin(data) : this.add(data);
      if (photo) onPhoto(photo);
    };
  }

  get isOpen() {
    return this.channel.readyState === 'open';
  }

  /** One photo at a time, so the pieces of two never mix. */
  send(photo: SentPhoto) {
    this.queue = this.queue.then(() => this.push(photo)).catch(() => undefined);
  }

  private async push({ round, index, blob }: SentPhoto) {
    const bytes = await blob.arrayBuffer();
    this.channel.send(JSON.stringify({ round, index, size: bytes.byteLength }));
    for (let at = 0; at < bytes.byteLength; at += PIECE) {
      if (this.channel.bufferedAmount > MAX_WAITING) await this.drained();
      this.channel.send(bytes.slice(at, at + PIECE));
    }
  }
  private drained() {
    return new Promise<void>((resolve) => {
      this.channel.addEventListener('bufferedamountlow', () => resolve(), { once: true });
      this.channel.addEventListener('close', () => resolve(), { once: true });
    });
  }

  private begin(text: string): null {
    const { round, index, size } = JSON.parse(text);
    this.coming = size > 0 && size <= MAX_SIZE ? { round, index, size, got: 0, parts: [] } : null;
    return null;
  }
  private add(part: ArrayBuffer): SentPhoto | null {
    const { coming } = this;
    if (!coming) return null;
    coming.parts.push(part);
    coming.got += part.byteLength;
    if (coming.got < coming.size) return null;
    this.coming = null;
    return { round: coming.round, index: coming.index, blob: new Blob(coming.parts, { type: 'image/jpeg' }) };
  }
}
