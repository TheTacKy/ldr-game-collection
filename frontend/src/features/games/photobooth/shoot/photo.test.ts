import { expect, it, vi } from 'vitest';
import type { Cutout } from '../scene/cutout/cutout';
import type { PictureLayer } from '../scene/cutout/cutoutMessages';
import { EMPTY_SCENE } from '../scene/scene';
import { combine } from './photo';

const sizes = new Map<Blob, number>();
const photo = (width: number) => {
  const blob = new Blob();
  sizes.set(blob, width);
  return blob;
};
vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
  if (!sizes.has(blob)) throw new Error('Not a picture');
  return { width: sizes.get(blob)!, close: () => undefined };
});
const made: { ids: string[]; size: number }[] = [];
const cutout = {
  photo: async (layers: PictureLayer[], _: string, size: number) => {
    made.push({ ids: layers.map((l) => l.id), size });
    return new Blob();
  },
} as unknown as Cutout;
const scene = { ...EMPTY_SCENE, background: '#fff' };

it('leaves out a photo that can’t be read, instead of losing the set', async () => {
  await combine(
    new Map([
      ['me', photo(900)],
      ['friend', new Blob(['?'])],
    ]),
    ['me', 'friend'],
    scene,
    cutout,
  );
  expect(made.pop()).toEqual({ ids: ['me'], size: 900 });
});
it('leaves out a photo larger than any camera here takes', async () => {
  await combine(
    new Map([
      ['me', photo(900)],
      ['friend', photo(9000)],
    ]),
    ['me', 'friend'],
    scene,
    cutout,
  );
  expect(made.pop()).toEqual({ ids: ['me'], size: 900 });
});
it('for a retake, somebody missing is a failure, so that the old photo stays', async () => {
  const both = ['me', 'friend'];
  for (const theirs of [undefined, new Blob(['?'])]) {
    const photos = new Map([['me', photo(900)]]);
    if (theirs) photos.set('friend', theirs);
    await expect(combine(photos, both, scene, cutout, true)).rejects.toThrow();
  }
  await combine(
    new Map([
      ['me', photo(900)],
      ['friend', photo(800)],
    ]),
    both,
    scene,
    cutout,
    true,
  );
  expect(made.pop()).toEqual({ ids: both, size: 900 });
});
