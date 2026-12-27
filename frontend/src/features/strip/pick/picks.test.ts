import { describe, expect, it } from 'vitest';
import { togglePick } from './picks';

describe('togglePick', () => {
  it('fills slots in the order chosen', () => expect(togglePick([4], 1, 4)).toEqual([4, 1]));
  it('removes a picked photo and closes the gap', () => expect(togglePick([4, 1, 0], 1, 4)).toEqual([4, 0]));
  it('ignores a photo when every slot is full', () => expect(togglePick([0, 1, 2, 3], 5, 4)).toEqual([0, 1, 2, 3]));
  it('swaps the photo in a single shot', () => expect(togglePick([0], 2, 1)).toEqual([2]));
});
