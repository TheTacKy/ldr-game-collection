import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { SharedRoom } from '../room/useRoom';
import { ReactionBar } from './ReactionBar';
import { ReactionLayer } from './ReactionLayer';
import { added, AT_ONCE, REACTIONS, type Floating } from './reactions';

it('shows no reactions while they are switched off', () => {
  const shared = { hearReactions: () => () => {} } as unknown as SharedRoom;
  expect(renderToString(createElement(ReactionBar, { shared }))).toBe('');
  expect(renderToString(createElement(ReactionLayer, { shared }))).toBe('');
});
it('knows the same six kinds as the server', () => {
  expect(REACTIONS.map((r) => r.kind)).toEqual(['hearts', 'like', 'balloons', 'confetti', 'fireworks', 'rain']);
});
it('floats at most five at once, letting the oldest go', () => {
  let floating: Floating[] = [];
  for (let key = 1; key <= AT_ONCE + 2; key++) floating = added(floating, { key, kind: 'hearts' });
  expect(floating.map((f) => f.key)).toEqual([3, 4, 5, 6, 7]);
});
