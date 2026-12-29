import type { ReactNode, RefObject } from 'react';
import type { Scene } from './scene';
import type { Camera } from '../../../camera/useCamera';
import type { CutoutHandle } from './cutout/useCutout';
import { PREVIEW, useLivePreview } from './useLivePreview';
import type { SharedRoom } from '../../../room/useRoom';
import { CameraMessage } from '../../../camera/CameraMessage';

interface Props {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  camera: Camera;
  cutout: CutoutHandle;
  shared: SharedRoom;
  scene: Scene;
  people: readonly string[];
  children?: ReactNode;
}

/** Everybody together, live. */
export function ScenePreview({ canvasRef, camera, cutout, shared, scene, people, children }: Props) {
  const on = camera.state === 'ready';
  const videoOf = (id: string) => (id === shared.me ? camera.videoRef.current : shared.videoOf(id));
  useLivePreview(canvasRef, on, { scene, people, videoOf }, cutout);
  return (
    <div className="scene">
      <canvas ref={canvasRef} width={PREVIEW} height={PREVIEW} role="img" aria-label="Live picture" hidden={!on} />
      <CameraMessage camera={camera} />
      {children}
    </div>
  );
}
