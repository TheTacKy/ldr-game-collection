export interface Player {
  id: string;
  /** Whether they made the room. */
  host: boolean;
  /** False while their connection is lost. */
  here: boolean;
}

/** What a game can see and do. It never touches the room itself. */
export interface Table {
  /** Goes up each time any game starts in this room. */
  readonly visit: number;
  now(): number;
  /** In order of arrival, so the creator is first. */
  players(): readonly Player[];
  /** Runs something later, unless the game has ended by then. Returns how to call it off. */
  later(ms: number, run: () => void): () => void;
  /** A number from 0 up to 1. */
  random(): number;
  /** The next of `size` things from a list, never the same twice in this room until all have been used. */
  draw(list: string, size: number): number;
  /** Places in `keys` of that many different ones. New ones come first, in this room and for people's accounts. */
  deal(list: string, keys: readonly string[], count: number): number[];
  send(to: string, message: object): void;
  sendAll(message: object): void;
  sendOthers(from: string, message: object): void;
}

/** Sends everybody their own view, which may differ: some games have secrets. */
export function tellEveryone(table: Table, game: Pick<Game, 'stateFor'>) {
  for (const { id } of table.players()) table.send(id, game.stateFor(id));
}
/** While somebody's connection is lost, nothing moves on without them. */
export const isPaused = (table: Table) => table.players().some((p) => !p.here);
/** Puts a list in a random order. */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** One game being played. It is thrown away when they go back to the space. */
export interface Game {
  /** Anything a device may send, so check it. */
  receive(from: string, message: Record<string, unknown>): void;
  playerChanged(id: string, how: 'back' | 'away' | 'left'): void;
  /** Everything this person may see, for when they open or reload the game. */
  stateFor(id: string): object;
}
