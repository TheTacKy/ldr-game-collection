import type { SentPhoto } from './photoChannel';
import { wait } from '../../shared/lib/draw';

const CHECK_MS = 100;
const GIVE_UP_MS = 30_000;

/** Friends' photos from the current round, as they arrive. */
export class PhotoInbox {
  private round = 0;
  private photos = new Map<string, Blob>();
  private slot = (index: number, id: string) => `${index}/${id}`;

  add(from: string, { round, index, blob }: SentPhoto) {
    if (round < this.round) return;
    if (round > this.round) this.clear(round);
    this.photos.set(this.slot(index, from), blob);
  }
  clear(round: number) {
    this.round = round;
    this.photos.clear();
  }

  /** Photo number `index` from everybody in `from`. It stops waiting for people who leave or take too long. */
  async gather(
    index: number,
    from: readonly string[],
    isHere: (id: string) => boolean,
    signal: AbortSignal,
  ): Promise<Map<string, Blob>> {
    const deadline = Date.now() + GIVE_UP_MS;
    const missing = () => from.some((id) => isHere(id) && !this.photos.has(this.slot(index, id)));
    while (missing() && Date.now() < deadline) await wait(CHECK_MS, signal);
    const found = new Map<string, Blob>();
    for (const id of from) {
      const blob = this.photos.get(this.slot(index, id));
      if (blob) found.set(id, blob);
    }
    return found;
  }
}
