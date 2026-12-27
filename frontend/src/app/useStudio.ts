import { useEffect, useState } from 'react';
import { cameraAllowed, useCamera } from '../features/camera/useCamera';
import { useCutout } from '../features/scene/cutout/useCutout';

/**
 * The camera and the cut-out. They wait for the lobby, where people can see why
 * the camera is needed, then stay on until `open` ends. Someone who has already
 * allowed the camera gets a head start while choosing a layout.
 */
export function useStudio(open: boolean, screen: string) {
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (!open) return setWanted(false);
    if (screen === 'lobby') return setWanted(true);
    if (screen !== 'layout') return;
    let live = true;
    void cameraAllowed().then((yes) => {
      if (live && yes) setWanted(true);
    });
    return () => {
      live = false;
    };
  }, [open, screen]);
  const camera = useCamera(wanted);
  const cutout = useCutout(camera.state === 'ready');
  return { camera, cutout };
}
