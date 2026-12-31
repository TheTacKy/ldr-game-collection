import type { ReactElement } from 'react';
import { expect, it, vi } from 'vitest';
import { Slider } from './Slider';

/** What its input does when the pointer lets go of it. */
const release = (letGo: boolean) => {
  const label = Slider({ name: 'Size', value: '1', min: 0, max: 2, at: 1, track: '', onMove: () => {}, letGo });
  const input = (label.props as { children: ReactElement[] }).children[1]!;
  return (input.props as { onPointerUp?: (e: unknown) => void }).onPointerUp;
};

it('gives the keyboard back after a drag only where asked to', () => {
  const blur = vi.fn();
  release(true)!({ currentTarget: { blur } });
  expect(blur).toHaveBeenCalledOnce();
  expect(release(false)).toBeUndefined();
});
