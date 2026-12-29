import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LinkState } from '../connection/peer';
import { Peers } from '../connection/peers';
import { PhotoInbox, type Presence } from '../connection/photoInbox';
import type { Lobby, Room } from './room';
import { RoomLine, type Ending, type RoomMessage } from './roomLine';

type Listener = (message: RoomMessage) => void;
const sameLinks = (a: Record<string, LinkState>, b: Record<string, LinkState>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((id) => a[id] === b[id]);

/** Everything shared with the others in a room. It knows no game's rules. */
export function useRoom(room: Room | null) {
  const line = useRef<RoomLine | null>(null);
  const peers = useRef<Peers | null>(null);
  const camera = useRef<MediaStreamTrack | null>(null);
  const [listeners] = useState(() => new Set<Listener>());
  const [inbox] = useState(() => new PhotoInbox());
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [links, setLinks] = useState<Record<string, LinkState>>({});
  const [ending, setEnding] = useState<Ending | null>(null);

  const seat = room?.seat;
  useEffect(() => {
    setLobby(null);
    setLinks({});
    setEnding(null);
    if (!seat) return;
    const connection = new RoomLine(seat, (message) => {
      switch (message.type) {
        case 'signal':
          return group.receive(message.from, message.data);
        case 'closed':
        case 'removed':
        case 'replaced':
          return setEnding(message.type);
        case 'lobby':
          group.sync(message.people);
          setLobby(message);
      }
      listeners.forEach((listener) => listener(message));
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
  }, [seat, inbox, listeners]);

  const actions = useMemo(
    () => ({
      send: (message: { type: string; [key: string]: unknown }) => line.current?.send(message) ?? false,
      /** Hears everything the server says, until the returned function is called. */
      listen: (listener: Listener) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      /** Turns a moment on the server's clock into the same moment on ours. */
      toLocal: (serverTime: number) => line.current?.toLocal(serverTime) ?? serverTime,
      setCamera: (track: MediaStreamTrack | null) => {
        camera.current = track;
        peers.current?.setCamera(track);
      },
      /** From now on only photos from this round count, and ours go to these people. */
      startPhotos: (round: number, people: readonly string[]) => {
        inbox.clear(round);
        peers.current?.startRound(people);
      },
      sendPhoto: (round: number, index: number, blob: Blob) => peers.current?.sendPhoto({ round, index, blob }),
      videoOf: (id: string) => peers.current?.videoOf(id) ?? null,
    }),
    [inbox, listeners],
  );

  const people = useMemo(() => lobby?.people.map((p) => p.id) ?? (seat ? [seat.you] : []), [lobby, seat]);
  const presence = useRef<(id: string) => Presence>(() => 'gone');
  presence.current = (id) => {
    const person = ending ? undefined : lobby?.people.find((p) => p.id === id);
    return !person ? 'gone' : person.here ? 'here' : 'away';
  };
  const me = seat?.you ?? '';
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

  return {
    ...actions,
    gather,
    lobby,
    links,
    ending,
    people,
    me,
    code: seat?.code ?? '',
    resumed: !!room?.resumed,
  };
}
export type SharedRoom = ReturnType<typeof useRoom>;
