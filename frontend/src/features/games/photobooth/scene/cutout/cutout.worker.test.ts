import { expect, it, vi } from 'vitest';
import type { CutoutReply, CutoutRequest } from './cutoutMessages';

const { made, closeModel } = vi.hoisted(() => ({ made: [] as EventTarget[], closeModel: vi.fn() }));
vi.mock('@mediapipe/tasks-vision/vision_wasm_module_internal.js?url', () => ({
  default: 'data:text/javascript,export default 1',
}));
vi.mock('@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url', () => ({ default: '' }));
/** Like the real one: its loader script sets this, but only the first time it is imported, and it's used up. */
let imported = false;
vi.mock('@mediapipe/tasks-vision', () => ({
  ImageSegmenter: {
    createFromOptions: async (_: unknown, { canvas }: { canvas: EventTarget }) => {
      const scope = self as { ModuleFactory?: unknown };
      if (!imported) scope.ModuleFactory = 1;
      imported = true;
      if (!scope.ModuleFactory) throw new Error('ModuleFactory not set.');
      scope.ModuleFactory = undefined;
      made.push(canvas);
      const plane = { getAsFloat32Array: () => new Float32Array(1), width: 1, height: 1 };
      return { close: closeModel, segmentForVideo: () => ({ confidenceMasks: [plane], close: () => undefined }) };
    },
  },
}));
class FakeCanvas extends EventTarget {
  getContext = () => ({ fillRect: () => undefined });
  transferToImageBitmap = () => ({});
}

it('starts the model again when the graphics context is lost', async () => {
  const replies: CutoutReply[] = [];
  const scope = { postMessage: (reply: CutoutReply) => replies.push(reply), onmessage: null as unknown };
  vi.stubGlobal('self', scope);
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  await import('./cutout.worker');
  const ask = (data: CutoutRequest) => (scope.onmessage as (e: { data: CutoutRequest }) => Promise<void>)({ data });

  await ask({ id: 1, type: 'load' });
  expect(made).toHaveLength(1);
  made[0]!.dispatchEvent(new Event('webglcontextlost'));
  await ask({ id: 2, type: 'live', layers: [], background: '#fff', size: 1 });
  expect(made).toHaveLength(2);
  expect(closeModel).toHaveBeenCalledOnce();
  expect(replies.map((r) => [r.id, r.error])).toEqual([
    [1, undefined],
    [2, undefined],
  ]);
});
