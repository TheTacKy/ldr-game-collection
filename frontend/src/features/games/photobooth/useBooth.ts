import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SharedRoom } from '../../room/useRoom';
import { useLatest } from '../../../shared/lib/useLatest';
import type { Booth, BoothMessage, Picks, Start, StripStyle, StyleChange } from './messages';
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
  const { listen, play, refresh, startPhotos, toLocal, connection, me, latest: soFar } = shared;
  const latest = useLatest(events);
  const [booth, setBooth] = useState<Booth | null>(null);
  const [scene, setScene] = useState<Scene>(EMPTY_SCENE);
  const [style, setStyle] = useState<StripStyle>({ frame: 'white', filter: 'none', line: '', lineBy: null });
  /** Changes to it that couldn't be sent, for when the connection is back. */
  const unsent = useRef<Partial<Pick<StripStyle, 'frame' | 'filter' | 'line'>>>({});
  const dragging = useRef<{ timer: number; latest: SceneChange | null }>({ timer: 0, latest: null });

  // Before anything is drawn, so that what's known already shows at once.
  useLayoutEffect(() => {
    const hear: Parameters<typeof listen>[0] = (heard) => {
      const message = heard as BoothMessage;
      switch (message.type) {
        case 'booth':
          setBooth(message);
          setScene(message.scene);
          setStyle({ frame: message.frame, filter: message.filter, line: message.line, lineBy: message.lineBy });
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
    };
    const stop = listen(hear),
      first = soFar();
    if (first) hear(first);
    return () => {
      stop();
      startPhotos(0, []); // Lets go of this visit's photos.
    };
  }, [listen, startPhotos, toLocal, latest, soFar]);
  const sendStyle = useCallback(() => {
    for (const [type, value] of Object.entries(unsent.current))
      if (play({ type, [type]: value })) delete unsent.current[type as 'frame' | 'filter' | 'line'];
  }, [play]);
  // This page may open after the server has spoken, so it always asks.
  useEffect(() => {
    latest.current.onConnected();
    refresh();
    sendStyle();
  }, [connection, refresh, sendStyle, latest]);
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
  /** Shown here at once. When both change something, the server's order decides. */
  const changeStyle = useCallback(
    (wanted: StyleChange) => {
      setStyle((now) => ({ ...now, ...wanted, ...('line' in wanted && { lineBy: me }) }));
      Object.assign(unsent.current, wanted);
      sendStyle();
    },
    [me, sendStyle],
  );
  return { booth, scene, changeScene: change, style, changeStyle };
}
