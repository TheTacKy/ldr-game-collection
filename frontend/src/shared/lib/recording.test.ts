import { afterEach, expect, it, vi } from 'vitest';
import { canRecord, clipName } from './recording';

afterEach(() => vi.unstubAllGlobals());

it('needs a recorder, and a canvas that can be watched', () => {
  const canvas = (prototype: object) => ({ prototype });
  expect(canRecord()).toBe(false);
  vi.stubGlobal('MediaRecorder', class {});
  vi.stubGlobal('HTMLCanvasElement', canvas({}));
  expect(canRecord()).toBe(false);
  vi.stubGlobal('HTMLCanvasElement', canvas({ captureStream: () => null }));
  expect(canRecord()).toBe(true);
  vi.stubGlobal('MediaRecorder', undefined);
  expect(canRecord()).toBe(false);
});
it('names every clip after its game and what the browser made', () => {
  expect(clipName('photobooth', 'video/webm;codecs=vp8')).toBe('photobooth-clip.webm');
  expect(clipName('photobooth', 'video/mp4;codecs=avc1')).toBe('photobooth-clip.mp4');
  expect(clipName('charades', 'video/mp4', 3)).toBe('charades-clip-3.mp4');
});
