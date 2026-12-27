import { describe, expect, it } from 'vitest';
import { PhotoChannel, type SentPhoto } from './photoChannel';

class FakeChannel extends EventTarget {
  readyState = 'open';
  bufferedAmount = 0;
  other?: FakeChannel;
  onmessage?: (e: { data: unknown }) => void;
  send(data: unknown) {
    this.other!.onmessage!({ data });
  }
}
function pair() {
  const a = new FakeChannel(),
    b = new FakeChannel(),
    got: SentPhoto[] = [];
  a.other = b;
  const sender = new PhotoChannel(
    a as unknown as RTCDataChannel,
    () => undefined,
    () => undefined,
  );
  new PhotoChannel(
    b as unknown as RTCDataChannel,
    (photo) => got.push(photo),
    () => undefined,
  );
  return { a, sender, got };
}
const bytes = (size: number, fill: number) => new Uint8Array(size).fill(fill);

describe('photo channel', () => {
  it('delivers photos whole and in order, even when sent together', async () => {
    const { sender, got } = pair(),
      sizes = [40_000, 16_384, 1];
    sizes.forEach((size, index) => sender.send({ round: 1, index, blob: new Blob([bytes(size, index)]) }));
    await expect.poll(() => got.length).toBe(3);
    for (const [i, photo] of got.entries())
      expect([photo.index, new Uint8Array(await photo.blob.arrayBuffer())]).toEqual([i, bytes(sizes[i]!, i)]);
  });
  it('ignores pieces that belong to nothing, and photos that are far too big', () => {
    const { a, got } = pair();
    a.send(new ArrayBuffer(5));
    a.send(JSON.stringify({ round: 1, index: 0, size: 1e12 }));
    a.send(new ArrayBuffer(5));
    expect(got).toEqual([]);
  });
});
