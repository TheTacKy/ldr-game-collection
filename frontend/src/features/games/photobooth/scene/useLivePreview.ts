import { useEffect, useRef, type RefObject } from 'react';
import type { CutoutHandle } from './cutout/useCutout';
import { drawColumns, fromVideo, grabSquare } from '../../../../shared/lib/draw';
import { arrange, type Scene } from './scene';

export const PREVIEW = 720;
/** Cameras send about 30 pictures a second, so working faster only wastes power. */
const FRAME_MS = 1000 / 31;

interface View {
  scene: Scene;
  people: readonly string[];
  videoOf: (id: string) => HTMLVideoElement | null;
}

/**
 * Draws everybody into one scene. The worker handles one frame at a time, so a
 * slow device shows fewer frames but the page itself never waits.
 */
export function useLivePreview(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  on: boolean,
  view: View,
  { ref: cutoutRef, state, fail }: CutoutHandle,
) {
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    if (!on) return;
    let frame = 0,
      last = 0,
      busy = false,
      live = true;

    async function draw(canvas: HTMLCanvasElement) {
      const { scene, people, videoOf } = viewRef.current,
        cutout = cutoutRef.current;
      const shown = arrange(scene, people).flatMap((layer) => {
        const video = videoOf(layer.id);
        return video ? [{ ...layer, video }] : [];
      });
      if (!shown.length) return;
      if (state !== 'ready' || !cutout || !shown.some((l) => l.cut))
        return drawColumns(
          canvas,
          shown.map((l) => fromVideo(l.video)),
        );
      const size = (share: number) => Math.round(PREVIEW * Math.min(1, share));
      const layers = await Promise.all(
        shown.map(async ({ video, ...layer }) => ({
          ...layer,
          picture: await grabSquare(video, size(layer.place.size)),
        })),
      );
      try {
        const result = await cutout.live(layers, scene.background, PREVIEW);
        if (live) canvas.getContext('2d')!.drawImage(result, 0, 0);
        result.close();
      } catch {
        if (live && cutoutRef.current === cutout) fail();
      }
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (busy || now - last < FRAME_MS || !canvasRef.current) return;
      last = now;
      busy = true;
      // A frame that can't be read is made up by the next one.
      draw(canvasRef.current)
        .catch(() => undefined)
        .finally(() => {
          busy = false;
        });
    };
    frame = requestAnimationFrame(tick);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [on, state, fail, canvasRef, cutoutRef]);
}
