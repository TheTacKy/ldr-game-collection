import { afterEach, expect, it, vi } from 'vitest';
import { SQUIGGLE } from './strokes';
import { captionOf, composeSheet, downloadWords, layoutOf, worthKeeping, type Drawing } from './sheet';

const names = (id: string) => ({ a: 'Maya', b: 'Leo' })[id] ?? '';
const strokes = [{ ...SQUIGGLE, points: [1, 1] }];
afterEach(() => vi.unstubAllGlobals());

it('fits any number of drawings on one picture that a browser can make', () => {
  for (const count of [1, 2, 3, 8, 9, 40, 200]) {
    const { columns, rows, width, height } = layoutOf(count);
    expect(columns * rows).toBeGreaterThanOrEqual(count);
    expect(columns * (rows - 1)).toBeLessThan(count);
    expect(Math.max(width, height)).toBeLessThanOrEqual(6000);
    expect(width * height).toBeLessThan(30_000_000);
  }
});
it('says what each drawing is and who drew it', () => {
  expect(captionOf({ prompt: 'ramen', by: 'a', strokes }, names)).toEqual(['ramen', 'by Maya']);
  expect(captionOf({ prompt: null, by: 'a', strokes, from: { by: 'b', strokes } }, names)).toEqual([
    'Finished by Maya',
    'from Leo’s squiggle',
  ]);
});
it('leaves out pages where nothing was drawn', () => {
  const squiggle: Drawing = { prompt: null, by: 'a', strokes: [], from: { by: 'b', strokes } };
  expect(worthKeeping([{ prompt: 'ramen', by: 'a', strokes: [] }, squiggle])).toEqual([squiggle]);
});
it('stops drawing when nobody wants the picture any more', async () => {
  const calls: string[] = [];
  const ctx: any = new Proxy(
    { getImageData: () => ({ data: new Uint8ClampedArray(4) }) },
    { get: (it: any, name: string) => it[name] ?? (() => void calls.push(name)), set: () => true },
  );
  vi.stubGlobal('document', {
    fonts: { ready: Promise.resolve() },
    createElement: () => ({ getContext: () => ctx, toDataURL: () => 'data:image/jpeg;base64,' }),
  });
  const stop = new AbortController();
  const sheet = composeSheet([{ prompt: 'ramen', by: 'a', strokes }], { a: 'Maya' }, stop.signal);
  stop.abort();
  await expect(sheet).rejects.toThrow('abort');
  expect(calls).not.toContain('arc');
});
const page = (strokes: number) => ({ prompt: null, by: 'a', strokes: Array(strokes).fill({}) });
const full = page(1),
  blank = page(0);

it('says why the download holds another number than the page shows', () => {
  expect(downloadWords([full, full], 2)).toEqual({ button: 'Download all 2 drawings', note: '' });
  expect(downloadWords([full], 1)).toEqual({ button: 'Download the drawing', note: '' });
  expect(downloadWords([full, full, blank, full], 2)).toEqual({
    button: 'Download all 3 drawings',
    note: 'Includes 2 from earlier games. Blank pages are left out.',
  });
  expect(downloadWords([full, blank], 2)).toEqual({
    button: 'Download the drawing',
    note: 'Blank pages are left out.',
  });
  expect(downloadWords([full, blank], 1)).toEqual({
    button: 'Download the drawing',
    note: 'It’s from an earlier game. Blank pages are left out.',
  });
  expect(downloadWords([blank, blank], 2)).toBeNull();
});
