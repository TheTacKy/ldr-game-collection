import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Camera } from '../../../camera/useCamera';
import type { SharedRoom } from '../../../room/useRoom';
import type { Start } from '../messages';
import type { CutoutHandle } from '../scene/cutout/useCutout';
import { Shoot } from './Shoot';

const nothing = () => undefined;
const draw = (clip: boolean) => {
  const start = {
    round: 1001,
    at: 0,
    every: 4200,
    count: 3,
    only: null,
    clip,
    scene: { background: 'apart', room: null, places: {} },
    strip: { layout: '1x1', title: true, date: true },
    people: ['a', 'b'],
    ideas: [],
  } satisfies Start;
  return renderToString(
    <Shoot
      start={start}
      shared={{ me: 'a', lost: false, ending: null, videoOf: () => null } as unknown as SharedRoom}
      camera={{ state: 'ready', videoRef: { current: null } } as unknown as Camera}
      cutout={{ state: 'ready', ref: { current: null } } as unknown as CutoutHandle}
      onDone={nothing}
      onClip={nothing}
      onStop={nothing}
      onTaken={nothing}
      onLeave={nothing}
    />,
  );
};

it('says that it’s filming, only when it is', () => {
  expect(draw(true)).toContain('Filming a short clip, no sound');
  expect(draw(false)).not.toContain('Filming');
});
