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
  send(to: string, message: object): void;
  sendAll(message: object): void;
  sendOthers(from: string, message: object): void;
}

/** One game being played. It is thrown away when they go back to the space. */
export interface Game {
  /** Anything a device may send, so check it. */
  receive(from: string, message: Record<string, unknown>): void;
  playerChanged(id: string, how: 'back' | 'away' | 'left'): void;
  /** Everything this person may see, for when they open or reload the game. */
  stateFor(id: string): object;
}
