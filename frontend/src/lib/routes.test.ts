import { describe, expect, it } from 'vitest';
import { codeIn, isBooth, roomPath } from './routes';

describe('addresses', () => {
  it('reads back the code in a room’s address', () => {
    expect(codeIn(roomPath('7k2m9xq4hd'))).toBe('7k2m9xq4hd');
    expect(codeIn('/booth/7k2m9xq4hd/')).toBe('7k2m9xq4hd');
  });
  it.each(['/', '/booth', '/booth/', '/booth/a/b', '/boothy/a'])('finds no code in %s', (path) =>
    expect(codeIn(path)).toBeNull(),
  );
  it('knows which pages are the booth', () =>
    expect(['/', '/booth', '/booth/x', '/boothy'].map((p) => isBooth(p))).toEqual([false, true, true, false]));
});
