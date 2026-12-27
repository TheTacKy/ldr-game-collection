export type CutoutRequest =
  | { id: number; type: 'load' }
  | { id: number; type: 'live' | 'photo'; picture: ImageBitmap; background: string };
export interface CutoutReply { id: number; frame?: ImageBitmap; blob?: Blob; error?: string }
type Waiting = { resolve: (reply: CutoutReply) => void; reject: (error: Error) => void };

/** Page-side handle for the cut-out worker. Pictures never leave this device. */
export class Cutout {
  private worker = new Worker(new URL('./cutout.worker.ts', import.meta.url), { type: 'module' });
  private waiting = new Map<number, Waiting>();
  private nextId = 1;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<CutoutReply>) => {
      const entry = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (!entry) return data.frame?.close();
      if (data.error) entry.reject(new Error(data.error)); else entry.resolve(data);
    };
    this.worker.onerror = () => this.failAll('The background worker stopped');
  }

  private failAll(message: string) {
    this.waiting.forEach((w) => w.reject(new Error(message)));
    this.waiting.clear();
  }
  private ask(build: (id: number) => CutoutRequest, transfer: Transferable[] = []): Promise<CutoutReply> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage(build(id), transfer);
    });
  }

  load() { return this.ask((id) => ({ id, type: 'load' })); }
  async live(picture: ImageBitmap, background: string) {
    return (await this.ask((id) => ({ id, type: 'live', picture, background }), [picture])).frame!;
  }
  async photo(picture: ImageBitmap, background: string) {
    return (await this.ask((id) => ({ id, type: 'photo', picture, background }), [picture])).blob!;
  }
  close() { this.worker.terminate(); this.failAll('Closed'); }
}
