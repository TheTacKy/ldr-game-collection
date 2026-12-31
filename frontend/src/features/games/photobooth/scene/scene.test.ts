import { describe, expect, it } from 'vitest';
import { APART, arrange, changeScene, EMPTY_SCENE, FULL, keepInside, sceneFor, TURNS } from './scene';

describe('arrange', () => {
  it('shows one person as they are', () =>
    expect(arrange(EMPTY_SCENE, ['a'])).toEqual([{ id: 'a', cut: false, place: FULL }]));
  it('uses the host’s room, with friends cut out in front', () => {
    expect(arrange(EMPTY_SCENE, ['a', 'b', 'c']).map((l) => [l.id, l.cut])).toEqual([
      ['a', false],
      ['b', true],
      ['c', true],
    ]);
  });
  it('can use somebody else’s room, until they leave', () => {
    const scene = changeScene(EMPTY_SCENE, { room: 'b' });
    expect(arrange(scene, ['a', 'b'])[0]!.id).toBe('b');
    expect(arrange(scene, ['a'])[0]!.id).toBe('a');
  });
  it('cuts everybody out on a colour, keeps chosen places, and starts within the picture', () => {
    const place = { x: 0.1, y: 1, size: 0.5 };
    const scene = changeScene({ ...EMPTY_SCENE, background: '#cdd3d5' }, { place: { id: 'b', ...place } });
    expect(arrange(scene, ['a', 'b'])[1]).toEqual({ id: 'b', cut: true, place });
    for (let n = 1; n <= 8; n++) {
      const people = Array.from({ length: n }, (_, i) => String(i));
      for (const l of arrange({ ...scene, places: {} }, people)) {
        expect(l.place.x).toBeGreaterThan(0.1);
        expect(l.place.x).toBeLessThan(0.9);
      }
    }
  });
  it('leaves everybody whole and uncut when they are side by side', () =>
    expect(arrange({ ...EMPTY_SCENE, background: APART }, ['a', 'b'])).toEqual([
      { id: 'a', cut: false, place: FULL },
      { id: 'b', cut: false, place: FULL },
    ]));
  it('copes with nobody', () => expect(arrange(EMPTY_SCENE, [])).toEqual([]));
});
it('keepInside never loses anybody', () =>
  expect(keepInside({ x: 5, y: -4, size: 0 })).toEqual({ x: 1, y: 0.3, size: 0.25 }));
describe('sceneFor', () => {
  const people = ['a', 'b'];
  const rooms = (room: string | null, background = 'original') =>
    [0, 1, 2, 3].map((photo) => arrange(sceneFor({ ...EMPTY_SCENE, background, room }, photo, people), people)[0]!.id);
  it('takes one photo in each room by turns, host first', () => expect(rooms(TURNS)).toEqual(['a', 'b', 'a', 'b']));
  it('stays in one room otherwise', () => {
    expect(rooms('b')).toEqual(['b', 'b', 'b', 'b']);
    expect(rooms(null)).toEqual(['a', 'a', 'a', 'a']);
  });
  it('changes nothing on a plain background', () => {
    const scene = { ...EMPTY_SCENE, background: '#cdd3d5', room: TURNS };
    expect(sceneFor(scene, 1, people)).toBe(scene);
  });
});
