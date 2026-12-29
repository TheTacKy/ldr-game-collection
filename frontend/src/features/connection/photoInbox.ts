import type { SentPhoto } from './photoChannel';
import { wait } from '../../shared/lib/draw';

const CHECK_MS = 100;
const GIVE_UP_MS = 30_000;
/** Long enough to reconnect and send again. */
const AWAY_MS = 15_000;
/** More than any layout takes. */
const MAX_PHOTOS = 20;

/** The round number for somebody's own face, which isn't part of any photos. */
export const FACE_ROUND = -1;

/** `away` means their connection dropped, and they may be back in a moment. */
export type Presence = 'here' | 'away' | 'gone';

/** Friends' photos from the current round, as they arrive. */
export class PhotoInbox {
  private round = 0;
  private photos = new Map<string, Blob>();
  private slot = (index: number, id: string) => `${index}/${id}`;

  add(from: string, { round, index, blob }: SentPhoto) {
    // Friends' devices choose these numbers, so they can't be allowed to replace the round or fill the memory.
    if (round !== this.round || !Number.isInteger(index) || index < 0 || index >= MAX_PHOTOS) return;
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
    presenceOf: (id: string) => Presence,
    signal: AbortSignal,
  ): Promise<Map<string, Blob>> {
    const began = Date.now(),
      lastHere = new Map<string, number>();
    const expected = (id: string) => {
      const presence = presenceOf(id),
        now = Date.now();
      if (presence === 'here') lastHere.set(id, now);
      return presence !== 'gone' && now - (lastHere.get(id) ?? began) < AWAY_MS;
    };
    const missing = () => from.some((id) => !this.photos.has(this.slot(index, id)) && expected(id));
    while (missing() && Date.now() - began < GIVE_UP_MS) await wait(CHECK_MS, signal);
    const found = new Map<string, Blob>();
    for (const id of from) {
      const blob = this.photos.get(this.slot(index, id));
      if (blob) found.set(id, blob);
    }
    return found;
  }
}
