import { useCallback, useEffect, useRef, useState } from 'react';
import type { SharedRoom } from '../../room/useRoom';
import { useLatest } from '../../../shared/lib/useLatest';
import type { Booth, BoothMessage, Picks, Start } from './messages';
import { changeScene, EMPTY_SCENE, type Scene, type SceneChange } from './scene/scene';

const DRAG_EVERY_MS = 50;

export interface BoothEvents {
  onBooth: (booth: Booth) => void;
  /** `at` is on this device's clock. */
  onStart: (start: Start) => void;
  onStop: () => void;
  onPicks: (picks: Picks) => void;
  onConnected: () => void;
}

/** The photobooth's side of the room: what the other person does, and the scene you share. */
export function useBooth(shared: SharedRoom, events: BoothEvents) {
  const { listen, play, refresh, startPhotos, toLocal, connection } = shared;
  const latest = useLatest(events);
  const [booth, setBooth] = useState<Booth | null>(null);
  const [scene, setScene] = useState<Scene>(EMPTY_SCENE);
  const dragging = useRef<{ timer: number; latest: SceneChange | null }>({ timer: 0, latest: null });

  useEffect(() => {
    const stop = listen((heard) => {
      const message = heard as BoothMessage;
      switch (message.type) {
        case 'booth':
          setBooth(message);
          setScene(message.scene);
          return latest.current.onBooth(message);
        case 'scene':
          return setScene((now) => changeScene(now, message.change));
        case 'start':
          startPhotos(message.round, message.people);
          return latest.current.onStart({ ...message, at: toLocal(message.at) });
        case 'stop':
          return latest.current.onStop();
        case 'picks':
          return latest.current.onPicks(message);
      }
    });
    return () => {
      stop();
      startPhotos(0, []); // Lets go of this visit's photos.
    };
  }, [listen, startPhotos, toLocal, latest]);
  // This page may open after the server has spoken, so it always asks.
  useEffect(() => {
    latest.current.onConnected();
    refresh();
  }, [connection, refresh, latest]);
  useEffect(() => {
    const { current: drag } = dragging;
    return () => {
      clearTimeout(drag.timer);
      drag.timer = 0;
    };
  }, []);

  const change = useCallback(
    (wanted: SceneChange) => {
      setScene((now) => changeScene(now, wanted));
      if (!wanted.place) return void play({ type: 'scene', change: wanted });
      // Dragging makes far more changes than anybody can see, so only the latest is sent.
      const { current: drag } = dragging;
      drag.latest = wanted;
      if (drag.timer) return;
      drag.timer = window.setTimeout(() => {
        drag.timer = 0;
        play({ type: 'scene', change: drag.latest! });
      }, DRAG_EVERY_MS);
    },
    [play],
  );
  return { booth, scene, changeScene: change };
}
