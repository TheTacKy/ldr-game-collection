import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LeaveToast } from './LeaveToast';

it('can hold back going, but never staying', () => {
  const draw = (disabled?: boolean) =>
    renderToString(
      <LeaveToast title="Play again?" text="" onStay={() => {}} onLeave={() => {}} disabled={disabled} />,
    ).match(/<button[^>]*>/g)!;
  expect(draw().map((button) => button.includes('disabled'))).toEqual([false, false]);
  expect(draw(true).map((button) => button.includes('disabled'))).toEqual([false, true]);
});
