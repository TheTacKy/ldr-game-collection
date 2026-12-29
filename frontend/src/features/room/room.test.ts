import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { joinRoom, leaveRoom, returnToRoom } from './room';

const CODE = '7k2m9xq4hd';
const seat = { code: CODE, title: 'Friday', you: 'id', host: false, name: 'Leo', avatar: 'bear' };
/** A new one of these is a new tab. */
class Store {
  private items = new Map<string, string>();
  getItem = (key: string) => this.items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.items.set(key, value);
  removeItem = (key: string) => void this.items.delete(key);
}
let here: boolean, keys: (string | undefined)[];
const newTab = () => vi.stubGlobal('sessionStorage', new Store());

beforeEach(async () => {
  here = false;
  keys = [];
  newTab();
  vi.stubGlobal('localStorage', new Store());
  vi.stubGlobal('fetch', async (_: string, { method, headers }: any) => {
    if (method === 'DELETE') return { ok: true, status: 204 };
    if (method === 'POST') return { ok: true, status: 201, json: async () => ({ ...seat, key: 'secret' }) };
    const key = headers.authorization?.replace('Bearer ', '');
    keys.push(key);
    if (key !== 'secret') return { ok: false, status: 404, json: async () => ({ error: 'This room is closed.' }) };
    return { ok: true, status: 200, json: async () => ({ ...seat, here }) };
  });
  await joinRoom(CODE, { name: 'Leo', avatar: 'bear' });
});
afterEach(() => vi.unstubAllGlobals());

it('reopening the link in a new tab takes the same place back', async () => {
  newTab();
  const room = await returnToRoom(CODE.toUpperCase());
  expect(room).toMatchObject({ resumed: true, seat: { key: 'secret', you: 'id' }, profile: { name: 'Leo' } });
  // From now on it is this tab's own place, so a reload keeps it.
  here = true;
  expect(await returnToRoom(CODE)).not.toBeNull();
});
it('a second tab does not take over a place that is in use', async () => {
  newTab();
  here = true;
  expect(await returnToRoom(CODE)).toBeNull();
  here = false;
  expect(await returnToRoom(CODE)).not.toBeNull();
});
it('a reload keeps its place even before the old connection has closed', async () => {
  here = true;
  expect((await returnToRoom(CODE))?.seat.key).toBe('secret');
});
it('leaving forgets both copies of the key', async () => {
  leaveRoom((await returnToRoom(CODE))!);
  keys = [];
  expect(await returnToRoom(CODE)).toBeNull();
  newTab();
  expect(await returnToRoom(CODE)).toBeNull();
  expect(keys).toEqual([]);
});
it('only the latest room is remembered', async () => {
  newTab();
  expect(await returnToRoom('another123')).toBeNull();
  expect(keys).toEqual([]);
});
