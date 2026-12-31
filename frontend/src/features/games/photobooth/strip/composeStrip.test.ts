import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Stroke } from '../../drawing/strokes';
import { layoutOf } from './layouts';
import { composeStrip, FRAMES, pageOf, stripLayout } from './stripPicture';

type Call = [name: string, ...args: any[]];
/** Every canvas made, with what was done to it. */
let made: { width: number; height: number; calls: Call[] }[] = [];
beforeEach(() => {
  made = [];
  const createElement = () => {
    const canvas = { width: 0, height: 0, calls: [] as Call[], toDataURL: () => 'data:image/jpeg;base64,' };
    const ctx: any = new Proxy({ canvas } as any, {
      get(it, name: string) {
        if (name in it) return it[name];
        return (...args: unknown[]) => {
          canvas.calls.push([name, ...args]);
          if (name === 'getImageData') return { data: new Uint8ClampedArray([200, 40, 20, 255]), at: args.slice(0, 4) };
          if (name === 'measureText') return { width: 100 };
        };
      },
    });
    made.push(canvas);
    return Object.assign(canvas, { getContext: () => ctx });
  };
  vi.stubGlobal('document', { createElement, fonts: { load: async () => [] } });
  vi.stubGlobal('createImageBitmap', async () => ({ close: () => undefined }));
  vi.stubGlobal('fetch', async () => ({ blob: async () => new Blob(['strip']) }));
});
afterEach(() => vi.unstubAllGlobals());

const LINE: Stroke = { tool: 'brush', color: '#c8372d', width: 20, alpha: 100, points: [10, 20, 900, 400] };
const WIDE = layoutOf('3x1');
const compose = (filter: 'none' | 'mono', doodles?: Stroke[][]) =>
  composeStrip([new Blob(), new Blob(), new Blob()], WIDE, FRAMES[0]!, ['Us'], filter, doodles);
const named = (name: string) => made.flatMap(({ calls }) => calls.filter(([called]) => called === name));

it('filters the photos and nothing around them, before anything is written', async () => {
  await compose('mono');
  const { slots } = stripLayout(WIDE, 1);
  expect(named('getImageData').map(([, ...at]) => at)).toEqual(slots.map((s) => [s.x, s.y, s.size, s.size]));
  expect([...named('putImageData')[0]![1].data]).toEqual([86, 86, 86, 255]);
  const strip = made.find(({ calls }) => calls.some(([name]) => name === 'putImageData'))!;
  const order = strip.calls.map(([name]) => name);
  expect(order.lastIndexOf('putImageData')).toBeLessThan(order.indexOf('fillText'));
});
it('draws the marks as large as the strip is, and then lets go of their pages', async () => {
  const sizes: number[][] = [];
  const { width } = stripLayout(WIDE, 1),
    scale = width / pageOf(WIDE).width;
  await compose('none', [[LINE], [LINE]]);
  const pages = made.filter(({ calls }) => calls.some(([name]) => name === 'lineTo' || name === 'clearRect'));
  for (const { calls } of pages) sizes.push(calls.find(([name]) => name === 'clearRect')!.slice(3));
  expect(scale).toBeCloseTo(1.992);
  expect(sizes).toEqual([
    [width, Math.ceil(pageOf(WIDE).height * scale)],
    [width, Math.ceil(pageOf(WIDE).height * scale)],
  ]);
  expect(named('stroke')).toHaveLength(2);
  expect(pages.map((page) => page.width)).toEqual([0, 0]);
});
