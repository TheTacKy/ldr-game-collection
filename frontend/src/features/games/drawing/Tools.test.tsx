import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Tools, type Drawer } from './Tools';

const tools = { tool: 'brush', color: '#000000', width: 16, alpha: 100, recent: [] } as unknown as Drawer;
/** How many of undo, redo and clear can't be pressed, on a page with something to do for each. */
const off = (locked: boolean) => {
  const html = renderToString(
    <Tools {...{ tools, locked }} untouched={false} redoable empty={false} full={null} onRevise={() => {}} />,
  );
  return html.match(/<button[^>]*class="button small"[^>]*disabled/g)?.length ?? 0;
};

it('locks undo, redo and clear, whatever is on the page', () => {
  expect([off(false), off(true)]).toEqual([0, 3]);
});
