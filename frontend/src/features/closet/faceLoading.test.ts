import { expect, it } from 'vitest';
import { facesToLoad, isClosetReady, startFaceLoads, type Face } from './useCloset';

const faces: Face[] = [
  { id: 'a', picture: null, inAccount: true },
  { id: 'b', picture: null, inAccount: true },
  { id: 'c', picture: new Blob(['c']), inAccount: true },
  { id: 'local', picture: null, inAccount: false },
];

it('loads only the selected account face outside the picker', () => {
  expect(facesToLoad(faces, 'b', false, ['a', 'b', 'c'])).toEqual(['b']);
  expect(facesToLoad(faces, null, false, ['a', 'b', 'c'])).toEqual([]);
});
it('prioritizes the selected face and skips duplicates and pictures already available', () => {
  expect(facesToLoad(faces, 'b', true, ['a', 'b', 'c', 'local', 'a'])).toEqual(['b', 'a']);
});
it('starts other previews even when the selected face is still retrying', async () => {
  let finish!: () => void;
  const selected = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const started: string[] = [];
  const loading = startFaceLoads(['b', 'a'], async (id) => {
    started.push(id);
    if (id === 'b') await selected;
  });
  expect(started).toEqual(['b', 'a']);
  finish();
  await loading;
});
it('does not allow edits before the current owner’s local shelf is merged', () => {
  expect(isClosetReady('alice', { owner: 'alice', localReady: false })).toBe(false);
  expect(isClosetReady('alice', { owner: 'alice', localReady: true })).toBe(true);
  expect(isClosetReady('bob', { owner: 'alice', localReady: true })).toBe(false);
  expect(isClosetReady('', { owner: '', localReady: true })).toBe(false);
});
