import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TopBar } from '../../shared/ui/TopBar';
import { Media, MediaButtons } from './MediaControls';
import type { CameraState } from './useCamera';
import type { MicState } from './useMicrophone';

const draw = (page: React.ReactNode, mic: MicState = 'off', camera: CameraState = 'off') =>
  renderToString(
    <Media.Provider value={{ camera: { state: camera }, mic: { state: mic }, unheard: null } as never}>
      {page}
    </Media.Provider>,
  );
const labels = (html: string) => [...html.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map((m) => m[1]);

it('calls the mic button by the same two names whatever turned it off', () => {
  expect(labels(draw(<MediaButtons />, 'on'))[0]).toBe('Turn off mic');
  for (const state of ['off', 'muted', 'blocked', 'missing'] as const)
    expect(labels(draw(<MediaButtons />, state))[0]).toBe('Turn on mic');
});
it('names the camera button after what it does', () => {
  expect(labels(draw(<MediaButtons />, 'off', 'ready'))[1]).toBe('Turn off camera');
  for (const state of ['off', 'blocked', 'missing', 'busy'] as const)
    expect(labels(draw(<MediaButtons />, 'off', state))[1]).toBe('Turn on camera');
});
it('has them in the top bar, unless they are on your own video', () => {
  expect(labels(draw(<TopBar />))).toContain('Turn on camera');
  expect(labels(draw(<TopBar mediaOnVideo />))).not.toContain('Turn on camera');
});
it('says what is wrong with the mic wherever the buttons are', () => {
  expect(draw(<TopBar mediaOnVideo />, 'blocked')).toContain('Your microphone is blocked');
});
