import { describe, expect, it } from 'vitest';
import { codeIn, isRoom, roomPath } from './routes';

describe('addresses', () => {
  it('reads back the code in a room’s address', () => {
    expect(codeIn(roomPath('7k2m9xq4hd'))).toBe('7k2m9xq4hd');
    expect(codeIn('/room/7k2m9xq4hd/')).toBe('7k2m9xq4hd');
  });
  it.each(['/', '/room', '/room/', '/room/a/b', '/roomy/a'])('finds no code in %s', (path) =>
    expect(codeIn(path)).toBeNull(),
  );
  it('knows which pages are a room', () =>
    expect(['/', '/room', '/room/x', '/roomy'].map((p) => isRoom(p))).toEqual([false, true, true, false]));
});
