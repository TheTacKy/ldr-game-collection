import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RoomLine, type RoomMessage } from './roomLine';

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: { type: string; sent: number }[] = [];
  onopen?: (() => void) | null;
  onclose?: (() => void) | null;
  onmessage?: ((e: { data: string }) => void) | null;
  constructor() {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  /** On a dead network the browser takes a long time to report this. */
  close() {
    this.readyState = 2;
  }
  open() {
    this.readyState = 1;
    this.onopen!();
  }
  say(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}
const latest = () => FakeSocket.all.at(-1)!;
let heard: RoomMessage[], line: RoomLine;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('location', { origin: 'https://example.test' });
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.all = [];
  heard = [];
  line = new RoomLine({ code: 'code', key: 'key', you: 'me' }, (message) => heard.push(message));
  latest().open();
});
afterEach(() => {
  line.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('connects again when the server goes silent', () => {
  const [old] = FakeSocket.all;
  vi.advanceTimersByTime(35_000);
  expect(FakeSocket.all.length).toBe(2);
  // The server ends the old connection, which must not end the room here.
  old!.say({ type: 'replaced' });
  latest().open();
  expect(heard.map((m) => m.type)).toEqual(['connected', 'lost', 'connected']);
});
it('says once that the connection is lost, however long it stays away', () => {
  latest().onclose!();
  vi.advanceTimersByTime(1000);
  latest().onclose!(); // The next try failed too.
  expect(heard.map((m) => m.type)).toEqual(['connected', 'lost']);
  vi.advanceTimersByTime(1000);
  latest().open();
  expect(heard.at(-1)).toEqual({ type: 'connected' });
});
it('stays connected while the server answers', () => {
  for (let i = 0; i < 100; i++) {
    vi.advanceTimersByTime(1000);
    for (const { type, sent } of latest().sent.splice(0))
      if (type === 'time') latest().say({ type, sent, now: Date.now() });
  }
  expect(FakeSocket.all.length).toBe(1);
});
it('does not come back once it is closed', () => {
  line.close();
  vi.advanceTimersByTime(120_000);
  expect(FakeSocket.all.length).toBe(1);
});
it('follows this device’s clock when it is corrected', () => {
  latest().say({ type: 'time', sent: Date.now() - 20, now: Date.now() });
  const slower = { type: 'time', sent: Date.now() - 200, now: Date.now() };
  latest().say(slower);
  expect(line.toLocal(1000)).toBe(990); // The quicker answer is more exact.
  latest().say({ ...slower, now: Date.now() + 5000 });
  expect(line.toLocal(10_000)).toBe(4900);
});
