import { Problem } from '../../shared/lib/api';
import { EMPTY, type Shelf } from './closet';

const NAME = 'ldr-closet';
const SHELVES = 'shelves';
/** Some browsers never answer when storage is off, instead of saying so. */
const GIVE_UP_MS = 3000;

type Step = (shelf: Shelf) => Shelf;
/** Reads one person's shelf, and changes it if there's a `step`. Both happen at once, so two tabs can't mix. */
export type Storage = (owner: string, step?: Step) => Promise<Shelf>;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('No answer')), GIVE_UP_MS);
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(SHELVES);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      clearTimeout(timer);
      resolve(request.result);
    };
  });
}

/** The browser's own database, which stays when it's closed. */
export function browserStorage(): Storage {
  let db: Promise<IDBDatabase> | null = null;
  return async (owner, step) => {
    const opened = await (db ??= open());
    return new Promise((resolve, reject) => {
      const work = opened.transaction(SHELVES, step ? 'readwrite' : 'readonly'),
        shelves = work.objectStore(SHELVES),
        request = shelves.get(owner);
      let shelf = EMPTY,
        refused: unknown;
      request.onsuccess = () => {
        shelf = { ...EMPTY, ...(request.result as Shelf | undefined) };
        if (!step) return;
        try {
          shelf = step(shelf);
          if (shelf === EMPTY) shelves.delete(owner);
          else shelves.put(shelf, owner);
        } catch (error) {
          refused = error;
          work.abort();
        }
      };
      work.oncomplete = () => resolve(shelf);
      work.onerror = work.onabort = () => reject(refused ?? work.error ?? new Error('Not saved'));
    });
  };
}

/**
 * Everybody's shelves in this browser. Guests share one, and each account has its own, which nobody else is
 * shown. Where the browser refuses to store anything, such as in some private windows, they last until the
 * page closes, and everything else still works.
 */
export class Drawer {
  /** Whether things stay after the page closes. */
  lasts = true;
  private known = new Map<string, Shelf>();
  constructor(private storage: Storage) {}

  read(owner: string): Promise<Shelf> {
    return this.use(owner);
  }
  /** Rejects with a Problem when the step does, and then nothing has changed. */
  change(owner: string, step: Step): Promise<Shelf> {
    return this.use(owner, step);
  }
  /** Leaves nothing of theirs behind. */
  async clear(owner: string) {
    await this.use(owner, () => EMPTY);
  }

  private async use(owner: string, step?: Step): Promise<Shelf> {
    if (this.lasts)
      try {
        const shelf = await this.storage(owner, step);
        this.known.set(owner, shelf);
        return shelf;
      } catch (error) {
        if (error instanceof Problem) throw error;
        this.lasts = false;
      }
    const shelf = this.known.get(owner) ?? EMPTY,
      next = step ? step(shelf) : shelf;
    this.known.set(owner, next);
    return next;
  }
}
