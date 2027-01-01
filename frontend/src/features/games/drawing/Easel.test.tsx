import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { Easel } from './Easel';
import type { Drawer } from './Tools';

const seen = vi.hoisted(() => [] as unknown[]);
vi.mock('./Tools', () => ({
  Tools: ({ locked }: { locked: boolean }) => {
    seen.push(locked);
    return null;
  },
}));
// The page's painter makes its canvases at once.
const ctx = { clearRect: () => {}, fillRect: () => {} };
vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
const tools = { tool: 'box', pen: {} } as unknown as Drawer;
const shared = { listen: () => () => {}, play: () => {}, connection: 1 } as never;
const draw = (paused: boolean) =>
  renderToString(
    <Easel shared={shared} tools={tools} state={{ turn: 1, strokes: [], undone: [] }} mine paused={paused} />,
  );

it('locks the buttons under the page once it may no longer change', () => {
  draw(false);
  draw(true);
  expect(seen).toEqual([false, true]);
});
