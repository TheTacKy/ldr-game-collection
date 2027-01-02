import { expect, it, vi } from 'vitest';
import { lazyGame } from './screens';

const Game = () => <p>Game</p>;

it('downloads a game once, and then has it at once', async () => {
  const load = vi.fn(async () => Game);
  const game = lazyGame('test', load);
  expect(load).not.toHaveBeenCalled();
  expect(game.ready()).toBeNull();
  await Promise.all([game.load(), game.load()]);
  expect(game.ready()).toBe(Game);
  await game.load();
  expect(load).toHaveBeenCalledTimes(1);
});
it('tries again after a download that failed', async () => {
  const load = vi.fn(async () => Game).mockRejectedValueOnce(new Error('offline'));
  const game = lazyGame('test', load);
  await expect(game.load()).rejects.toThrow('offline');
  expect(game.ready()).toBeNull();
  await game.load();
  expect(game.ready()).toBe(Game);
});
