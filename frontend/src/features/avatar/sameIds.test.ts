import { expect, test } from 'vitest';
import * as server from '../../../../backend/src/rooms/look';
import { EXTRA_LIMITS, OPTIONS, STARTERS } from './look';

const ids = (options: readonly { id: string }[]) => options.map((option) => option.id);

test('the room server knows exactly the parts that can be picked here', () => {
  const { extra, ...parts } = OPTIONS;
  expect(Object.fromEntries(Object.entries(parts).map(([part, options]) => [part, ids(options)]))).toEqual(
    server.PARTS,
  );
  expect(ids(extra)).toEqual(server.EXTRAS);
  expect(EXTRA_LIMITS).toEqual(server.EXTRA_LIMITS);
});
test('older accounts get the avatar they remember', () => {
  expect(STARTERS).toEqual(server.STARTERS);
});
