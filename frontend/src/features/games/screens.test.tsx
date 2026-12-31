import { Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { lazyGame, type GameProps } from './screens';

it('loads a game only when first rendered and reuses it after loading', async () => {
  const load = vi.fn(async () => () => <p>Game ready</p>);
  const Game = lazyGame('test', load);
  const draw = () =>
    renderToString(
      <Suspense fallback={<p>Loading</p>}>
        <Game {...({} as GameProps)} />
      </Suspense>,
    );
  expect(load).not.toHaveBeenCalled();
  expect(draw()).toContain('Loading');
  await vi.waitFor(() => expect(draw()).toContain('Game ready'));
  expect(load).toHaveBeenCalledTimes(1);
  expect(draw()).toContain('Game ready');
  expect(load).toHaveBeenCalledTimes(1);
});
