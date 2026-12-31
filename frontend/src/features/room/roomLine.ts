import type { ReactionKind } from '../reactions/reactions';
import type { News, Point, Seat } from './room';

export type Ending = 'closed' | 'removed' | 'replaced';
/** What the room server sends. */
export type RoomMessage =
  | ({ type: 'room' } & News)
  /** Somebody else took a step, perhaps on the way `to` a game. */
  | ({ type: 'walk'; id: string; to?: Point } & Point)
  /** For the game being played, which knows what it means. */
  | { type: 'play'; visit: number; message: GameMessage }
  | { type: 'signal'; from: string; data: unknown }
  /** Either of them, ourselves included, floating something over their own picture. */
  | { type: 'react'; from: string; kind: ReactionKind }
  /** Not from the server: the connection is new, so replies to older messages won't come. */
  | { type: 'connected' }
  /** Not from the server either: the connection dropped, and it is trying again. */
  | { type: 'lost' }
  | { type: Ending };
export interface GameMessage {
  type: string;
  [key: string]: unknown;
}
type TimeReply = { type: 'time'; sent: number; now: number };

const RETRY_MS = 1000;
const CLOCK_CHECKS = 5;
const CLOCK_EVERY_MS = 150;
const BEAT_MS = 10_000;
/** A browser can take many minutes to notice that a network has gone. */
const MAX_SILENT_BEATS = 2;

/** The live connection to a room. It reconnects by itself until the room ends. */
export class RoomLine {
  private socket!: WebSocket;
  private open = true;
  private connected = false;
  private timers = new Set<number>();
  /** Server time minus ours, from the quickest answer so far. */
  private clock = { offset: 0, delay: Infinity };

  constructor(
    private seat: Seat,
    private onMessage: (message: RoomMessage) => void,
  ) {
    this.connect();
  }

  /** Returns whether it could be sent. */
  send(message: GameMessage) {
    if (this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }
  /** Turns a moment on the server's clock into the same moment on ours. */
  toLocal(serverTime: number) {
    return serverTime - this.clock.offset;
  }

  close() {
    this.open = false;
    this.timers.forEach((timer) => clearTimeout(timer));
    this.socket.close();
  }

  private later(ms: number, run: () => void) {
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, ms);
    this.timers.add(timer);
  }

  private connect() {
    const socket = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/rooms/${this.seat.code}/live`);
    this.socket = socket;
    socket.onopen = () => {
      this.send({ type: 'hello', key: this.seat.key });
      this.clock.delay = Infinity;
      this.connected = true;
      this.onMessage({ type: 'connected' });
      for (let i = 0; i < CLOCK_CHECKS; i++) this.later(i * CLOCK_EVERY_MS, () => this.askTime());
    };
    let silent = 0;
    const beat = window.setInterval(() => {
      if (!this.open) return clearInterval(beat);
      if (silent++ < MAX_SILENT_BEATS) return this.askTime();
      clearInterval(beat);
      // Nothing more from this one counts, such as being told that the next one replaced it.
      socket.onopen = socket.onclose = socket.onmessage = null;
      socket.close();
      this.lose();
      this.connect();
    }, BEAT_MS);
    socket.onclose = () => {
      clearInterval(beat);
      if (!this.open) return;
      this.lose();
      this.later(RETRY_MS, () => this.connect());
    };
    socket.onmessage = ({ data }) => {
      if (!this.open) return;
      silent = 0;
      const message = JSON.parse(data) as RoomMessage | TimeReply;
      if (message.type === 'time') return this.setClock(message);
      if (message.type === 'closed' || message.type === 'removed' || message.type === 'replaced') this.close();
      this.onMessage(message);
    };
  }

  private lose() {
    if (this.connected) this.onMessage({ type: 'lost' });
    this.connected = false;
  }
  private askTime() {
    this.send({ type: 'time', sent: Date.now() });
  }
  private setClock({ sent, now }: TimeReply) {
    const received = Date.now(),
      delay = received - sent,
      offset = now - (sent + received) / 2;
    // Each answer is right to within half its delay. Two that can't both be mean this device's clock was changed.
    const changed = Math.abs(offset - this.clock.offset) > (delay + this.clock.delay) / 2 + 1;
    if (delay < this.clock.delay || changed) this.clock = { delay, offset };
  }
}
