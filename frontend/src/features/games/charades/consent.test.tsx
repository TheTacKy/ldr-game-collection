import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { consent, type Standing } from './consent';
import { ReplayChoice } from './ReplayViews';

/** Both said yes, and somebody is acting with their camera on. */
const PLAYING: Standing = {
  able: true,
  said: { mine: true, both: true, theyAsked: true },
  refused: false,
  acting: true,
  lost: false,
  paused: false,
  filmed: true,
  done: 0,
  clips: 0,
};
const now = (change: Partial<Standing> = {}) => consent({ ...PLAYING, ...change });
const NOBODY = { mine: false, both: false, theyAsked: false };
const MINE = { ...NOBODY, mine: true };

it('records only while both have said yes, this person hasn’t taken it back, and somebody acts', () => {
  expect(now()).toMatchObject({ on: true, record: true, sign: true });
  for (const said of [undefined, NOBODY, MINE, { ...NOBODY, theyAsked: true }])
    expect(now({ said })).toMatchObject({ on: false, record: false, sign: false });
  expect(now({ refused: true })).toMatchObject({ on: false, record: false });
  expect(now({ able: false })).toMatchObject({ on: false, record: false });
  expect(now({ acting: false })).toMatchObject({ on: true, record: false, sign: false });
});
it('stops here while a connection is lost, but keeps the sign up, as the other side may not know yet', () => {
  for (const change of [{ lost: true }, { paused: true }])
    expect(now(change)).toMatchObject({ on: true, record: false, sign: true });
  expect(now({ lost: true, filmed: false }).sign).toBe(false);
  // The other yes may have come since.
  expect(now({ lost: true, said: MINE }).sign).toBe(true);
});
it('keeps the sign up after a no until the server has heard it', () => {
  for (const lost of [false, true])
    expect(now({ refused: true, lost })).toMatchObject({ stopping: true, sign: true, mine: false });
  expect(now({ refused: true, said: NOBODY })).toMatchObject({ stopping: false, sign: false });
});
it('has something to lose once a prompt is done, even with no clips of its own', () => {
  expect(now().atStake).toBe(false);
  expect(now({ done: 1 }).atStake).toBe(true);
  expect(now({ done: 1, said: MINE }).atStake).toBe(false);
  expect(now({ clips: 1 }).atStake).toBe(true);
});

const nothing = () => undefined;
const draw = (change: Partial<Standing> = {}) => {
  const replays = { ...now(change), clips: [], recording: now(change).record, agree: nothing, refuse: nothing, clear: nothing }; // prettier-ignore
  return renderToString(
    <ReplayChoice {...{ replays }} theirName="Leo" paused={false} lost={!!change.lost} over={false} />,
  );
};
it('shows no choice without a recorder', () => {
  expect(draw({ able: false, said: NOBODY })).toBe('');
  expect(draw({ able: false, said: { ...NOBODY, theyAsked: true } })).toBe('');
  expect(draw({ said: NOBODY })).toContain('Record replays');
});
it('shows the sign while recording, and after a no that hasn’t arrived', () => {
  expect(draw()).toMatch(/data-recording.*Recording for your replay/);
  const waiting = draw({ refused: true, lost: true });
  expect(waiting).toMatch(/data-recording.*Stopped here/);
  expect(waiting).not.toContain('<button');
});
it('says that stopping deletes for both, even with no clips here', () => {
  expect(draw({ acting: false, done: 1 })).toContain('Stop and delete for both');
  expect(draw({ acting: false })).toContain('Turn off');
});
