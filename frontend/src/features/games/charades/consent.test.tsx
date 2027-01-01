import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { consent, type Standing } from './consent';
import { ReplayChoice } from './ReplayViews';
import type { Clip } from './replays';

/** Both said yes, and somebody is acting with their camera on. */
const PLAYING: Standing = {
  able: true,
  said: { mine: true, both: true, theyAsked: true, hear: false, waiting: false, ended: false },
  refused: false,
  acting: true,
  lost: false,
  paused: false,
  filmed: true,
  seen: true,
  done: 0,
  clips: 0,
  over: false,
};
const now = (change: Partial<Standing> = {}) => consent({ ...PLAYING, ...change });
const NOBODY = { mine: false, both: false, theyAsked: false, hear: false, waiting: false, ended: false };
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
it('keeps the sign up in any phase until the other page has heard a no', () => {
  const said = { ...NOBODY, waiting: true };
  for (const change of [{}, { acting: false }, { paused: true }, { lost: true }, { filmed: false }])
    expect(now({ said, ...change })).toMatchObject({ on: false, record: false, stopping: true, sign: true });
  // Nobody can be recorded without a camera, whoever acts.
  expect(now({ said, seen: false })).toMatchObject({ stopping: true, sign: false });
});
it('lets go of what it has before it follows a new yes, when it missed a no', () => {
  const said = { ...PLAYING.said!, hear: true };
  expect(now({ said })).toMatchObject({ on: false, record: false });
});
it('records again once both have said yes again, even while the old no is on its way', () => {
  const said = { ...PLAYING.said!, waiting: true };
  expect(now({ said })).toMatchObject({ on: true, record: true, sign: true, stopping: false, mine: true });
});
it('has something to lose once a prompt is done, even with no clips of its own', () => {
  expect(now().atStake).toBe(false);
  expect(now({ done: 1 }).atStake).toBe(true);
  expect(now({ done: 1, said: MINE }).atStake).toBe(false);
  expect(now({ clips: 1 }).atStake).toBe(true);
});

const nothing = () => undefined;
const draw = (change: Partial<Standing> = {}, over = false, clips: Clip[] = []) => {
  const replays = { ...now(change), clips, recording: now(change).record, agree: nothing, refuse: nothing, clear: nothing }; // prettier-ignore
  return renderToString(
    <ReplayChoice
      {...{ replays }}
      theirName="Leo"
      paused={false}
      lost={!!change.lost}
      over={over}
      playing={now(change).sign}
    />,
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
it('says that the other side may still record, while that is so', () => {
  const said = { ...NOBODY, waiting: true };
  for (const acting of [true, false]) {
    const waiting = draw({ said, acting });
    expect(waiting).toMatch(/data-recording.*Stopped here/);
    expect(waiting).toContain('Leo’s side may record until it hears this, then its clips go.');
    expect(waiting).not.toContain('<button');
  }
});
it('says that stopping deletes for both, even with no clips here', () => {
  expect(draw({ acting: false, done: 1 })).toContain('Stop and delete for both');
  expect(draw({ acting: false })).toContain('Turn off');
});
it('says the same neutral thing to both after a no, and only once the clips are gone', () => {
  const ENDED = { ...NOBODY, ended: true };
  const off = 'Replays are off. The clips are deleted.';
  expect(draw({ said: ENDED })).toContain(off);
  expect(draw({ said: ENDED, acting: false, done: 2 })).toContain(off);
  expect(draw({ said: ENDED })).not.toContain('Leo');
  for (const change of [{ said: { ...ENDED, hear: true } }, { said: { ...ENDED, waiting: true } }])
    expect(draw(change)).not.toContain('The clips are deleted');
  expect(draw({ said: { ...ENDED, hear: true } })).toContain('Stopping for both of you');
  // Nothing was recorded, so there was nothing to delete.
  const early = draw({ said: ENDED, acting: false });
  expect(early).toContain('Replays are off.');
  expect(early).not.toContain('The clips are deleted');
});
it('says what makes clips go, also that reloading or leaving the page does', () => {
  const clip = { index: 0, blob: new Blob(), url: '' };
  for (const words of [draw({ said: NOBODY, acting: false }), draw({ acting: false, done: 1 }, true, [clip])]) {
    expect(words).toMatch(/stop.*play.*again.*go/);
    expect(words).toContain('Reloading or leaving the page loses yours.');
  }
});
it('says how much of a go a clip keeps, before anybody agrees and at the end', () => {
  const clip = { index: 0, blob: new Blob(), url: '' };
  for (const words of [draw({ said: NOBODY, acting: false }), draw({ acting: false, done: 1 }, true, [clip])])
    expect(words).toContain('Each clip keeps the last 30 seconds');
});
it('stops recording and takes the sign down once the other person has gone for good', () => {
  const waiting = { ...NOBODY, waiting: true };
  for (const said of [PLAYING.said, waiting])
    expect(now({ said, over: true })).toMatchObject({ record: false, sign: false });
  // The clips stay.
  expect(now({ over: true }).on).toBe(true);
});
