import { describe, expect, it } from 'vitest';
import { LAYOUTS } from './layouts';
import { boxBlur, firm, guidedUpscale } from './matte';
import { togglePick } from './picks';
import { stripLayout, STRIP, stripCaption } from './strip';

describe('togglePick', () => {
  it('fills slots in the order chosen', () => expect(togglePick([4], 1, 4)).toEqual([4, 1]));
  it('removes a picked photo and closes the gap', () => expect(togglePick([4, 1, 0], 1, 4)).toEqual([4, 0]));
  it('ignores a photo when every slot is full', () => expect(togglePick([0, 1, 2, 3], 5, 4)).toEqual([0, 1, 2, 3]));
  it('swaps the photo in a single shot', () => expect(togglePick([0], 2, 1)).toEqual([2]));
});

describe('layouts', () => {
  it('has unique ids and always offers spare photos', () => {
    expect(new Set(LAYOUTS.map((l) => l.id)).size).toBe(LAYOUTS.length);
    for (const l of LAYOUTS) expect(l.photos).toBeGreaterThan(l.slots);
  });
  it.each(LAYOUTS.map((l) => [l.id, l] as const))('%s fits its slots exactly inside the margins', (_, l) => {
    const { slots, width, height } = stripLayout(l);
    expect(slots).toHaveLength(l.slots);
    expect(new Set(slots.map((s) => `${s.x},${s.y}`)).size).toBe(l.slots);
    const last = slots.at(-1)!;
    expect(last.x + last.size + STRIP.margin).toBe(width);
    expect(last.y + last.size + STRIP.footer).toBe(height);
  });
});

describe('caption', () => {
  it('puts the room title above the date', () => {
    expect(stripCaption()).toHaveLength(1);
    expect(stripCaption('Beach day')).toEqual(['Beach day', ...stripCaption()]);
  });
});

describe('matte', () => {
  it('firm clamps and rises', () => {
    expect(firm(0.1)).toBe(0);
    expect(firm(0.9)).toBe(1);
    expect(firm(0.5)).toBeLessThan(firm(0.6));
  });
  it('boxBlur leaves a flat plane flat, including the borders', () => {
    for (const v of boxBlur(new Float32Array(35).fill(0.5), 7, 5, 2)) expect(v).toBeCloseTo(0.5, 5);
  });
  it('guidedUpscale moves a blurry edge onto the real one', () => {
    const w = 32, W = 128, guide = new Float32Array(w * w), mask = new Float32Array(w * w), full = new Float32Array(W * W);
    for (let i = 0; i < w * w; i++) { const x = i % w; guide[i] = x < 16 ? 0.1 : 0.9; mask[i] = Math.min(1, Math.max(0, (x - 12) / 8)); }
    for (let i = 0; i < W * W; i++) full[i] = i % W < 64 ? 0.1 : 0.9;
    const out = guidedUpscale({ data: mask, width: w, height: w }, guide, { data: full, width: W, height: W });
    const row = 64 * W;
    expect(out[row + 66]! - out[row + 61]!).toBeGreaterThan(0.45);
    expect(out[row + 5]!).toBeLessThan(0.05);
    expect(out[row + 122]!).toBeGreaterThan(0.95);
  });
});
