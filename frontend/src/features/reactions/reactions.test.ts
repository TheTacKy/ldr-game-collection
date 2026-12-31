import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { SharedRoom } from '../room/useRoom';
import { ReactionBar } from './ReactionBar';
import { added, AT_ONCE, REACTIONS, type Floating } from './reactions';

it('offers the six reactions as labelled buttons', () => {
  const page = renderToString(createElement(ReactionBar, { shared: {} as SharedRoom }));
  expect(page.match(/<button/g)).toHaveLength(6);
  expect(REACTIONS.map((r) => r.kind)).toEqual(['hearts', 'like', 'balloons', 'confetti', 'fireworks', 'rain']);
  for (const { label } of REACTIONS) expect(page).toContain(label);
});
it('floats at most five at once, letting the oldest go', () => {
  let floating: Floating[] = [];
  for (let key = 1; key <= AT_ONCE + 2; key++) floating = added(floating, { key, kind: 'hearts' });
  expect(floating.map((f) => f.key)).toEqual([3, 4, 5, 6, 7]);
});
