import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lobby, Start } from '../../room/room';
import type { Picks } from '../../room/roomLine';
import type { SharedRoom } from '../../room/useRoom';
import { useLatest } from '../../../shared/lib/useLatest';
import { changeScene, EMPTY_SCENE, type Scene, type SceneChange } from './scene/scene';

const DRAG_EVERY_MS = 50;

export interface BoothEvents {
  onLobby: (lobby: Lobby) => void;
  /** `at` is on this device's clock. */
  onStart: (start: Start) => void;
  onStop: () => void;
  onPicks: (picks: Picks) => void;
  onConnected: () => void;
}

/** The photobooth's side of the room: what the other person does, and the scene you share. */
export function useBooth({ listen, send, startPhotos, toLocal }: SharedRoom, events: BoothEvents) {
  const latest = useLatest(events);
  const [scene, setScene] = useState<Scene>(EMPTY_SCENE);
  const dragging = useRef<{ timer: number; latest: SceneChange | null }>({ timer: 0, latest: null });

  useEffect(
    () =>
      listen((message) => {
        switch (message.type) {
          case 'lobby':
            setScene(message.scene);
            return latest.current.onLobby(message);
          case 'scene':
            return setScene((now) => changeScene(now, message.change));
          case 'start':
            startPhotos(message.round, message.people);
            return latest.current.onStart({ ...message, at: toLocal(message.at) });
          case 'stop':
            return latest.current.onStop();
          case 'picks':
            return latest.current.onPicks(message);
          case 'connected':
            return latest.current.onConnected();
        }
      }),
    [listen, startPhotos, toLocal, latest],
  );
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
      if (!wanted.place) return void send({ type: 'scene', change: wanted });
      // Dragging makes far more changes than anybody can see, so only the latest is sent.
      const { current: drag } = dragging;
      drag.latest = wanted;
      if (drag.timer) return;
      drag.timer = window.setTimeout(() => {
        drag.timer = 0;
        send({ type: 'scene', change: drag.latest! });
      }, DRAG_EVERY_MS);
    },
    [send],
  );
  return { scene, changeScene: change };
}
