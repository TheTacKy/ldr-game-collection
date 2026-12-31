import type { Game, Player, Table } from './game.js';

/** For the tests: two people, a clock that only moves when told to, and a record of what each is sent. */
export function fakeTable({ visit = 1, random = () => 0 }: { visit?: number; random?: () => number } = {}) {
  let players: Player[] = [
    { id: 'a', host: true, here: true },
    { id: 'b', host: false, here: true },
  ];
  let time = 0,
    planned: { at: number; run: () => void }[] = [];
  const drawn = new Map<string, number>();
  const sent: { to: string; [key: string]: any }[] = [];
  const send = (to: string, message: object) => void sent.push({ to, ...structuredClone(message) });
  const table: Table = {
    visit,
    now: () => time,
    players: () => players,
    random,
    later(ms, run) {
      const plan = { at: time + ms, run };
      planned.push(plan);
      return () => void (planned = planned.filter((p) => p !== plan));
    },
    draw(list, size) {
      const next = drawn.get(list) ?? 0;
      drawn.set(list, next + 1);
      return next % size;
    },
    // In order, so that a test knows what comes next.
    deal(list, keys, count) {
      const start = drawn.get(list) ?? 0,
        most = Math.min(count, keys.length);
      drawn.set(list, start + most);
      return Array.from({ length: most }, (_, i) => (start + i) % keys.length);
    },
    send,
    sendAll: (message) => players.forEach(({ id }) => send(id, message)),
    sendOthers: (from, message) => players.filter(({ id }) => id !== from).forEach(({ id }) => send(id, message)),
  };
  return {
    table,
    sent,
    last: (to: string, type: string) => sent.findLast((m) => m.to === to && m.type === type),
    pass(ms: number) {
      const end = time + ms;
      for (;;) {
        const next = planned.filter((p) => p.at <= end).sort((x, y) => x.at - y.at)[0];
        if (!next) break;
        planned = planned.filter((p) => p !== next);
        time = Math.max(time, next.at);
        next.run();
      }
      time = end;
    },
    /** Somebody's connection drops, or comes back. */
    here(game: Game, id: string, here: boolean) {
      players = players.map((p) => (p.id === id ? { ...p, here } : p));
      game.playerChanged(id, here ? 'back' : 'away');
    },
  };
}
