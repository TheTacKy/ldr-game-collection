import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RemoteSound } from './remoteSound';

/** Whether the browser would let the page make a sound by now. */
let allowed = false;
let playing = 0;
const page = new EventTarget();
const press = async (type: string) => {
  page.dispatchEvent(new Event(type));
  await new Promise((done) => setTimeout(done));
};

beforeEach(() => {
  allowed = false;
  playing = 0;
  vi.stubGlobal(
    'Audio',
    class {
      srcObject = null;
      pause = () => undefined;
      play = async () => {
        if (!allowed) throw new DOMException('', 'NotAllowedError');
        playing++;
      };
    },
  );
  vi.stubGlobal('MediaStream', class {});
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
});
afterEach(() => vi.unstubAllGlobals());
const track = {} as MediaStreamTrack;

it('keeps trying until a press that the browser accepts', async () => {
  const blocked = vi.fn();
  new RemoteSound(blocked).play(track);
  await press('keydown'); // Escape, for example, doesn't count.
  expect(playing).toBe(0);
  expect(blocked).toHaveBeenLastCalledWith(true);
  allowed = true;
  await press('pointerup'); // A finger counts only once it lifts.
  expect(playing).toBe(1);
  expect(blocked).toHaveBeenLastCalledWith(false);
  await press('pointerup');
  expect(playing).toBe(1);
});
it('stays silent once stopped', async () => {
  const sound = new RemoteSound(vi.fn());
  sound.play(track);
  sound.stop();
  allowed = true;
  await press('pointerdown');
  expect(playing).toBe(0);
});
it('says nothing when sound is allowed from the start', async () => {
  allowed = true;
  const blocked = vi.fn();
  new RemoteSound(blocked).play(track);
  await press('keydown');
  expect(playing).toBe(1);
  expect(blocked).not.toHaveBeenCalled();
});
