import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LinkState } from '../connection/peer';
import { Peers } from '../connection/peers';
import { PhotoInbox, type Presence } from '../connection/photoInbox';
import type { Lobby, Room, Start } from './room';
import { RoomLine, type Ending, type Picks } from './roomLine';
import { changeScene, EMPTY_SCENE, type Scene, type SceneChange } from '../scene/scene';

/** Stands in for a server id when one camera is shared. */
export const ME = 'me';
const ALONE = [ME];
const DRAG_EVERY_MS = 50;

const sameLinks = (a: Record<string, LinkState>, b: Record<string, LinkState>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((id) => a[id] === b[id]);

export interface RoomEvents {
  onLobby: (lobby: Lobby) => void;
  onStart: (start: Start) => void;
  onStop: () => void;
  onPicks: (picks: Picks) => void;
  onConnected: () => void;
}

/** Everything shared with the others in a room. For a shared camera only the scene is used. */
export function useRoom(room: Room | null, events: RoomEvents) {
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const line = useRef<RoomLine | null>(null);
  const peers = useRef<Peers | null>(null);
  const camera = useRef<MediaStreamTrack | null>(null);
  const dragging = useRef<{ timer: number; latest: SceneChange | null }>({ timer: 0, latest: null });
  const [inbox] = useState(() => new PhotoInbox());
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [scene, setScene] = useState<Scene>(EMPTY_SCENE);
  const [links, setLinks] = useState<Record<string, LinkState>>({});
  const [ending, setEnding] = useState<Ending | null>(null);

  // Changing a room's details keeps `seat` the same, so the connection stays up.
  const seat = room?.seat;
  const open = !!room;
  useEffect(() => {
    setLobby(null);
    setScene(EMPTY_SCENE);
    setLinks({});
    setEnding(null);
    if (!seat) return;
    const connection = new RoomLine(seat, (message) => {
      switch (message.type) {
        case 'lobby':
          group.sync(message.people);
          setLobby(message);
          setScene(message.scene);
          return eventsRef.current.onLobby(message);
        case 'scene':
          return setScene((now) => changeScene(now, message.change));
        case 'signal':
          return group.receive(message.from, message.data);
        case 'start':
          inbox.clear(message.round);
          group.startRound(message.people);
          return eventsRef.current.onStart({ ...message, at: connection.toLocal(message.at) });
        case 'stop':
          return eventsRef.current.onStop();
        case 'picks':
          return eventsRef.current.onPicks(message);
        case 'connected':
          return eventsRef.current.onConnected();
        default:
          return setEnding(message.type);
      }
    });
    const group = new Peers(seat.you, {
      signal: (to, data) => connection.send({ type: 'signal', to, data }),
      onChange: () => setLinks((old) => (sameLinks(old, group.states()) ? old : group.states())),
      onPhoto: (from, photo) => inbox.add(from, photo),
    });
    group.setCamera(camera.current);
    line.current = connection;
    peers.current = group;
    return () => {
      line.current = null;
      peers.current = null;
      connection.close();
      group.close();
      inbox.clear(0);
    };
  }, [open, seat, inbox]);

  const actions = useMemo(
    () => ({
      send: (message: { type: string; [key: string]: unknown }) => line.current?.send(message) ?? false,
      changeScene: (change: SceneChange) => {
        setScene((now) => changeScene(now, change));
        if (!change.place) {
          line.current?.send({ type: 'scene', change });
          return;
        }
        // Dragging makes far more changes than anybody can see, so only the latest is sent.
        const { current: drag } = dragging;
        drag.latest = change;
        if (drag.timer) return;
        drag.timer = window.setTimeout(() => {
          drag.timer = 0;
          line.current?.send({ type: 'scene', change: drag.latest! });
        }, DRAG_EVERY_MS);
      },
      setCamera: (track: MediaStreamTrack | null) => {
        camera.current = track;
        peers.current?.setCamera(track);
      },
      sendPhoto: (round: number, index: number, blob: Blob) => peers.current?.sendPhoto({ round, index, blob }),
      videoOf: (id: string) => peers.current?.videoOf(id) ?? null,
    }),
    [],
  );

  const people = useMemo(() => lobby?.people.map((p) => p.id) ?? (seat ? [seat.you] : ALONE), [lobby, seat]);
  const presence = useRef<(id: string) => Presence>(() => 'gone');
  presence.current = (id) => {
    const person = ending ? undefined : lobby?.people.find((p) => p.id === id);
    return !person ? 'gone' : person.here ? 'here' : 'away';
  };
  const me = seat?.you ?? ME;
  /** Everybody else's photo number `index`, once it has arrived. */
  const gather = useCallback(
    (index: number, from: readonly string[], signal: AbortSignal) =>
      inbox.gather(
        index,
        from.filter((id) => id !== me),
        (id) => presence.current(id),
        signal,
      ),
    [me, inbox],
  );

  return { ...actions, gather, lobby, scene, links, ending, people, me };
}
export type SharedRoom = ReturnType<typeof useRoom>;
