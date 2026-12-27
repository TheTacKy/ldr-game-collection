import { describe, expect, it } from 'vitest';
import { boxBlur, firm, guidedUpscale } from './matte';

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
    const w = 32,
      W = 128,
      guide = new Float32Array(w * w),
      mask = new Float32Array(w * w),
      full = new Float32Array(W * W);
    for (let i = 0; i < w * w; i++) {
      const x = i % w;
      guide[i] = x < 16 ? 0.1 : 0.9;
      mask[i] = Math.min(1, Math.max(0, (x - 12) / 8));
    }
    for (let i = 0; i < W * W; i++) full[i] = i % W < 64 ? 0.1 : 0.9;
    const out = guidedUpscale({ data: mask, width: w, height: w }, guide, { data: full, width: W, height: W });
    const row = 64 * W;
    expect(out[row + 66]! - out[row + 61]!).toBeGreaterThan(0.45);
    expect(out[row + 5]!).toBeLessThan(0.05);
    expect(out[row + 122]!).toBeGreaterThan(0.95);
  });
});
