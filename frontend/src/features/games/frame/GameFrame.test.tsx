import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Camera } from '../../camera/useCamera';
import type { SharedRoom } from '../../room/useRoom';
import { GameFrame } from './GameFrame';

const person = (id: string, here: boolean) => ({ id, name: id, here });
const draw = (props: { over?: boolean; looking?: boolean }, here = false) =>
  renderToString(
    <GameFrame
      shared={
        { me: 'Maya', lost: false, links: {}, news: { people: [person('Maya', true), person('Leo', here)] }, videoOf: () => null } as unknown as SharedRoom // prettier-ignore
      }
      camera={{ state: 'off', videoRef: { current: null } } as unknown as Camera}
      title="Charades"
      status="You got 3 together"
      busy={false}
      onLeave={() => undefined}
      {...props}
    >
      <button type="button">Play clip 1</button>
    </GameFrame>,
  );

it('switches its buttons off while it’s paused, unless there’s only something to look at', () => {
  expect(draw({})).toMatch(/<fieldset[^>]*disabled/);
  expect(draw({}, true)).not.toMatch(/<fieldset[^>]*disabled/);
  expect(draw({ looking: true })).not.toMatch(/<fieldset[^>]*disabled/);
  expect(draw({ looking: true })).toContain('Paused until Leo is back');
});
it('has nothing that needs two once the other person has gone for good', () => {
  expect(draw({}, true)).toContain('Hearts');
  const over = draw({ over: true });
  expect(over).not.toContain('Hearts');
  expect(over).not.toMatch(/<fieldset[^>]*disabled/);
  expect(over).toContain('You got 3 together');
});
