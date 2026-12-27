import type { Lobby, Seat, Start } from './room';
import type { SceneChange } from '../scene/scene';

export type Ending = 'closed' | 'removed' | 'replaced';
export interface Picks {
  from: string;
  round: number;
  picks: number[];
  layout: string;
}
/** What the room server sends. */
export type RoomMessage =
  | ({ type: 'lobby' } & Lobby)
  | ({ type: 'start' } & Start)
  | ({ type: 'picks' } & Picks)
  | { type: 'scene'; change: SceneChange }
  | { type: 'signal'; from: string; data: unknown }
  | { type: 'stop'; round: number }
  /** Not from the server: the connection is new, so replies to older messages won't come. */
  | { type: 'connected' }
  | { type: Ending };
type TimeReply = { type: 'time'; sent: number; now: number };

const RETRY_MS = 1000;
const CLOCK_CHECKS = 5;
const CLOCK_EVERY_MS = 150;

/** The live connection to a room. It reconnects by itself until the room ends. */
export class RoomLine {
  private socket!: WebSocket;
  private open = true;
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
  send(message: { type: string; [key: string]: unknown }) {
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
      this.onMessage({ type: 'connected' });
      for (let i = 0; i < CLOCK_CHECKS; i++)
        this.later(i * CLOCK_EVERY_MS, () => this.send({ type: 'time', sent: Date.now() }));
    };
    socket.onclose = () => {
      if (this.open) this.later(RETRY_MS, () => this.connect());
    };
    socket.onmessage = ({ data }) => {
      if (!this.open) return;
      const message = JSON.parse(data) as RoomMessage | TimeReply;
      if (message.type === 'time') return this.setClock(message);
      if (message.type === 'closed' || message.type === 'removed' || message.type === 'replaced') this.close();
      this.onMessage(message);
    };
  }

  private setClock({ sent, now }: TimeReply) {
    const received = Date.now(),
      delay = received - sent;
    if (delay < this.clock.delay) this.clock = { delay, offset: now - (sent + received) / 2 };
  }
}
