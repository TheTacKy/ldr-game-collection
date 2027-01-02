import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LinkState } from '../connection/peer';
import { Peers } from '../connection/peers';
import { FACE_ROUND, PhotoInbox, type Presence } from '../connection/photoInbox';
import type { ReactionKind, Sent } from '../reactions/reactions';
import { settled, stepped, type Places } from './places';
import type { News, Room } from './room';
import { RoomLine, type Ending, type GameMessage } from './roomLine';

type Listener = (message: GameMessage) => void;
const sameLinks = (a: Record<string, LinkState>, b: Record<string, LinkState>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((id) => a[id] === b[id]);

/** Everything shared with the others in a room. It knows no game's rules. */
export function useRoom(room: Room | null, face: Blob | null) {
  const line = useRef<RoomLine | null>(null);
  const peers = useRef<Peers | null>(null);
  const camera = useRef<MediaStreamTrack | null>(null);
  /** Our microphone, or null while it's off or muted. */
  const mic = useRef<MediaStreamTrack | null>(null);
  const [listeners] = useState(() => new Set<Listener>());
  const [inbox] = useState(() => new PhotoInbox());
  const [reactionListeners] = useState(() => new Set<(reaction: Sent) => void>());
  /** The game being played, known as soon as the server says so. */
  const visit = useRef<number | null>(null);
  /** How that game stands, as last heard. */
  const latest = useRef<GameMessage | null>(null);
  /** The game we've heard about since it started, so that it can be shown. */
  const [heard, setHeard] = useState<number | null>(null);
  const asked = useRef<number | null>(null);
  const [news, setNews] = useState<News | null>(null);
  const [places, setPlaces] = useState<Places>({});
  /** Goes up on every new connection, after which older messages won't be answered. */
  const [connection, setConnection] = useState(0);
  /** Whether our own connection has dropped, and is being made again. */
  const [lost, setLost] = useState(false);
  /** Pictures of other people's own faces, for their avatars. They only live in this tab. */
  const [faces, setFaces] = useState<Record<string, Blob>>({});
  const [links, setLinks] = useState<Record<string, LinkState>>({});
  /** Whether the browser is holding their voice back until this page is clicked. */
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [ending, setEnding] = useState<Ending | null>(null);

  const seat = room?.seat;
  const ice = useRef<RTCIceServer[]>([]);
  ice.current = room?.ice ?? [];
  useEffect(() => {
    setNews(null);
    setPlaces({});
    setFaces({});
    visit.current = asked.current = latest.current = null;
    setHeard(null);
    setLinks({});
    setSoundBlocked(false);
    setLost(false);
    setEnding(null);
    if (!seat) return;
    const live = new RoomLine(seat, (message) => {
      switch (message.type) {
        case 'signal':
          return group.receive(message.from, message.data);
        case 'closed':
        case 'removed':
        case 'replaced':
          return setEnding(message.type);
        case 'connected':
          live.send({ type: 'camera', on: !!camera.current });
          live.send({ type: 'mic', on: !!mic.current });
          asked.current = null;
          setLost(false);
          return setConnection((n) => n + 1);
        case 'lost':
          return setLost(true);
        case 'room':
          if (visit.current !== (message.game?.visit ?? null)) latest.current = null;
          visit.current = message.game?.visit ?? null;
          // Before its page is there to ask, so that it opens complete.
          if (visit.current !== null && asked.current !== visit.current) {
            asked.current = visit.current;
            live.send({ type: 'state', visit: visit.current });
          }
          group.sync(message.people);
          setPlaces((now) => settled(now, message.people));
          return setNews(message);
        case 'walk':
          return setPlaces((now) => stepped(now, message));
        case 'react':
          return reactionListeners.forEach((listener) => listener(message));
        case 'play':
          // Late, from a game that has ended.
          if (message.visit !== visit.current) return;
          // The photobooth has its own word for it.
          if (['state', 'booth'].includes(message.message.type)) latest.current = message.message;
          setHeard(message.visit);
          return listeners.forEach((listener) => listener(message.message));
      }
    });
    const group = new Peers(seat.you, ice.current, {
      signal: (to, data) => live.send({ type: 'signal', to, data }),
      onChange: () => {
        setLinks((old) => (sameLinks(old, group.states()) ? old : group.states()));
        setSoundBlocked(group.soundBlocked);
      },
      onPhoto: (from, photo) => {
        if (photo.round === FACE_ROUND) setFaces((now) => ({ ...now, [from]: photo.blob }));
        else inbox.add(from, photo);
      },
    });
    group.setCamera(camera.current);
    group.setMic(mic.current);
    line.current = live;
    peers.current = group;
    return () => {
      line.current = null;
      peers.current = null;
      live.close();
      group.close();
      inbox.clear(0);
    };
  }, [seat, inbox, listeners, reactionListeners]);

  // After the effect above, so that a new room's links get it too.
  useEffect(() => peers.current?.setFace(face), [face, seat]);

  const actions = useMemo(
    () => ({
      send: (message: GameMessage) => line.current?.send(message) ?? false,
      /** Sends something to the game being played. Returns whether it could be sent. */
      play: (message: GameMessage) => line.current?.send({ type: 'play', visit: visit.current, message }) ?? false,
      /** Asks for the game as it stands, for when it opens or the connection is new. */
      refresh: () => void line.current?.send({ type: 'state', visit: visit.current }),
      /** The game as it stood when we last heard, for a page that has just opened. */
      latest: () => latest.current,
      /** Ends the game for both, and goes back to the space. */
      leaveGame: () => void line.current?.send({ type: 'back', visit: visit.current }),
      /** Hears everything meant for the game being played, until the returned function is called. */
      listen: (listener: Listener) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      react: (kind: ReactionKind) => void line.current?.send({ type: 'react', kind }),
      /** Hears either person's reactions, until the returned function is called. */
      hearReactions: (listener: (reaction: Sent) => void) => {
        reactionListeners.add(listener);
        return () => void reactionListeners.delete(listener);
      },
      /** Turns a moment on the server's clock into the same moment on ours. */
      toLocal: (serverTime: number) => line.current?.toLocal(serverTime) ?? serverTime,
      setCamera: (track: MediaStreamTrack | null) => {
        const changed = !track !== !camera.current;
        camera.current = track;
        if (changed) line.current?.send({ type: 'camera', on: !!track });
        peers.current?.setCamera(track);
      },
      setMic: (track: MediaStreamTrack | null) => {
        const changed = !track !== !mic.current;
        mic.current = track;
        if (changed) line.current?.send({ type: 'mic', on: !!track });
        peers.current?.setMic(track);
      },
      /** From now on only photos from this round count, and ours go to these people. */
      startPhotos: (round: number, people: readonly string[]) => {
        inbox.clear(round);
        peers.current?.startRound(people);
      },
      sendPhoto: (round: number, index: number, blob: Blob) => peers.current?.sendPhoto({ round, index, blob }),
      videoOf: (id: string) => peers.current?.videoOf(id) ?? null,
    }),
    [inbox, listeners, reactionListeners],
  );

  const people = useMemo(() => news?.people.map((p) => p.id) ?? (seat ? [seat.you] : []), [news, seat]);
  const presence = useRef<(id: string) => Presence>(() => 'gone');
  presence.current = (id) => {
    const person = ending ? undefined : news?.people.find((p) => p.id === id);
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
    news,
    heard,
    places,
    connection,
    lost,
    faces,
    links,
    soundBlocked,
    ending,
    people,
    me,
  };
}
export type SharedRoom = ReturnType<typeof useRoom>;
