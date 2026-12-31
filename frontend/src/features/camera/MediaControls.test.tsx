import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Media, MediaControls } from './MediaControls';
import type { MicState } from './useMicrophone';

const labelFor = (state: MicState) => {
  const media = { camera: { state: 'off' }, mic: { state }, unheard: null };
  const html = renderToString(
    <Media.Provider value={media as never}>
      <MediaControls />
    </Media.Provider>,
  );
  return html.match(/<button[^>]*>([^<]*)</)![1];
};

it('calls the mic button by the same two names whatever turned it off', () => {
  expect(labelFor('on')).toBe('Turn off mic');
  for (const state of ['off', 'muted', 'blocked', 'missing'] as const) expect(labelFor(state)).toBe('Turn on mic');
});
