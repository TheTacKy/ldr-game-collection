import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Media } from '../../camera/MediaControls';
import type { SharedRoom } from '../../room/useRoom';
import { MicNote } from './MicNote';

const shared = (theirMic: boolean) =>
  ({ me: 'a', news: { people: [{ id: 'a' }, { id: 'b', name: 'Leo', mic: theirMic }] } }) as unknown as SharedRoom;
const draw = (silent: boolean, theirMic = true) =>
  renderToString(
    <Media value={{ mic: { state: 'off', toggle: () => undefined } } as never}>
      <MicNote shared={shared(theirMic)} silent={silent} />
    </Media>,
  );

it('tells whoever guesses that their mic is off, but not whoever acts without speaking', () => {
  expect(draw(false)).toContain('Your mic is off');
  expect(draw(true)).toBe('');
});
it('still tells whoever acts that the other can’t be heard', () => {
  expect(draw(true, false)).toMatch(/Leo.*mic is off/);
});
