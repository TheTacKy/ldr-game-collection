import type { Layer } from '../scene';

export interface PictureLayer extends Layer {
  picture: ImageBitmap;
}
type Work = { type: 'load' } | { type: 'live' | 'photo'; layers: PictureLayer[]; background: string; size: number };
export type CutoutRequest = Work & { id: number };
export interface CutoutReply {
  id: number;
  frame?: ImageBitmap;
  blob?: Blob;
  error?: string;
}
type Waiting = { resolve: (reply: CutoutReply) => void; reject: (error: Error) => void };

/** Page-side handle for the worker that cuts people out and builds the scene. */
export class Cutout {
  private worker = new Worker(new URL('./cutout.worker.ts', import.meta.url), { type: 'module' });
  private waiting = new Map<number, Waiting>();
  private nextId = 1;
  private closed = false;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<CutoutReply>) => {
      const entry = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (!entry) return data.frame?.close();
      if (data.error) entry.reject(new Error(data.error));
      else entry.resolve(data);
    };
    this.worker.onerror = () => this.failAll('The background worker stopped');
  }

  private failAll(message: string) {
    this.waiting.forEach((w) => w.reject(new Error(message)));
    this.waiting.clear();
  }
  private ask(work: Work, transfer: Transferable[] = []): Promise<CutoutReply> {
    if (this.closed) return Promise.reject(new Error('Closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ ...work, id }, transfer);
    });
  }

  load() {
    return this.ask({ type: 'load' });
  }
  async live(layers: PictureLayer[], background: string, size: number) {
    return (
      await this.ask(
        { type: 'live', layers, background, size },
        layers.map((l) => l.picture),
      )
    ).frame!;
  }
  async photo(layers: PictureLayer[], background: string, size: number) {
    return (
      await this.ask(
        { type: 'photo', layers, background, size },
        layers.map((l) => l.picture),
      )
    ).blob!;
  }
  close() {
    this.closed = true;
    this.worker.terminate();
    this.failAll('Closed');
  }
}
