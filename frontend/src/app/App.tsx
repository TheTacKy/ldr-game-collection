import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EMPTY_DRAFT } from '../features/room/create/CreateRoom';
import { LeaveToast } from '../shared/ui/LeaveToast';
import { layoutOf } from '../features/strip/layouts';
import { leaveRoom, type Lobby as LobbyNews, type Room, type Start, type StripChoice } from '../features/room/room';
import type { Picks } from '../features/room/roomLine';
import { codeIn, HOME, isBooth, NEW_ROOM, roomPath } from '../shared/lib/routes';
import { slide, type Direction } from '../shared/lib/slide';
import { stripCaption } from '../features/strip/stripPicture';
import { useBackButton } from './useBackButton';
import { useLatest } from '../shared/lib/useLatest';
import { usePhotos } from '../features/strip/result/usePhotos';
import { usePicks } from '../features/strip/pick/usePicks';
import { useRejoin } from '../features/room/useRejoin';
import { ME, useRoom } from '../features/room/useRoom';
import { useSteps, type Screen } from './useSteps';
import { useStudio } from './useStudio';
import { ChooseLayout } from '../features/strip/choose/ChooseLayout';
import { Create } from '../features/room/create/Create';
import { Home } from '../features/home/Home';
import { Lobby } from '../features/room/lobby/Lobby';
import { Pick } from '../features/strip/pick/Pick';
import { Result } from '../features/strip/result/Result';
import { Shoot } from '../features/shoot/Shoot';

const BEFORE_PHOTOS: Screen[] = ['create', 'layout', 'lobby'];
/** Where picks from the others belong. Elsewhere they'd change the next set of photos. */
const WITH_PHOTOS: Screen[] = ['shoot', 'pick', 'result'];
const DEFAULT_STRIP: StripChoice = { layout: '1x4', title: true, date: true };
/** Long enough for the slide to finish before the countdown begins. */
const SETTLE_MS = 1100;
const addressOf = ({ seat }: Room) => (seat ? roomPath(seat.code) : NEW_ROOM);
const sameStrip = (a: StripChoice, b: StripChoice) => a.layout === b.layout && a.title === b.title && a.date === b.date;

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (isBooth() ? 'create' : 'home'));
  const [invite, setInvite] = useState(() => codeIn());
  const [room, setRoom] = useState<Room | null>(null);
  const [strip, setStrip] = useState(DEFAULT_STRIP);
  const [start, setStart] = useState<Start | null>(null);
  const [photos, showPhotos] = usePhotos();
  const [notice, setNotice] = useState('');
  const [asking, setAsking] = useState(false);
  const draftRef = useRef(EMPTY_DRAFT);
  /** After a reload the host takes the strip from the server, instead of the other way round. */
  const adoptStrip = useRef(false);
  const allTaken = useRef(false);
  /** True as soon as photos begin, because a stop can arrive before the slide to that page has. */
  const shooting = useRef(false);
  const { picks, showMine, receive, clearPicks, forgetWaiting } = usePicks();
  const now = useLatest({ screen, room, strip, start });
  const go = (direction: Direction, to: Screen) => slide(direction, () => setScreen(to));

  const begin = useCallback(
    (next: Start) => {
      shooting.current = true;
      allTaken.current = false;
      slide('down', () => {
        setStart(next);
        setStrip(next.strip);
        showPhotos([]);
        clearPicks();
        setNotice('');
        setScreen('shoot');
      });
    },
    [showPhotos, clearPicks],
  );
  const backToLobby = useCallback((why = '') => {
    if (!shooting.current) return;
    shooting.current = false;
    slide('up', () => {
      setNotice(why);
      setScreen('lobby');
    });
  }, []);

  const takePicks = ({ from, round, picks: theirs, layout }: Partial<Picks> & Omit<Picks, 'from'>) => {
    const { screen: at, start: current, room: ours } = now.current;
    if (round !== current?.round || !WITH_PHOTOS.includes(at)) return;
    if (receive(theirs, !!from && from === ours?.seat?.you)) setStrip((s) => ({ ...s, layout }));
  };

  const shared = useRoom(room, {
    onLobby: ({ title, strip: theirs, round, picked }: LobbyNews) => {
      const guest = !now.current.room?.host;
      if (guest) setRoom((r) => (r && r.title !== title ? { ...r, title } : r));
      if (adoptStrip.current || (guest && now.current.screen === 'lobby')) setStrip(theirs);
      adoptStrip.current = false;
      if (picked) takePicks({ round, ...picked });
    },
    onStart: (next) => {
      if (BEFORE_PHOTOS.includes(now.current.screen)) begin(next);
    },
    onStop: () => {
      if (!allTaken.current) backToLobby('Someone stopped the photos.');
    },
    onConnected: forgetWaiting,
    onPicks: takePicks,
  });
  const { send, setCamera, lobby, ending } = shared;
  const endingRef = useLatest(ending);
  useRejoin(room, ending, setRoom);
  const choose = (next: number[], layout = strip.layout) => {
    showMine(next, send({ type: 'picks', round: start?.round, picks: next, layout }));
    setStrip({ ...strip, layout });
  };
  useEffect(() => {
    if (room?.host && lobby && !sameStrip(lobby.strip, strip)) send({ type: 'strip', strip });
  }, [room, lobby, strip, send]);

  const { camera, cutout } = useStudio(!!room, screen);
  useEffect(() => setCamera(camera.track), [camera.track, setCamera]);

  const sayReady = useCallback(
    (ready: boolean) => {
      if (now.current.room?.seat) return send({ type: 'ready', ready, round: lobby?.round });
      if (ready)
        begin({ round: 0, at: Date.now() + SETTLE_MS, scene: shared.scene, strip: now.current.strip, people: [ME] });
    },
    [now, send, lobby, shared.scene, begin],
  );
  const stopShoot = useCallback(
    (why = '') => {
      send({ type: 'stop', round: now.current.start?.round });
      backToLobby(why);
    },
    [now, send, backToLobby],
  );
  const finishShoot = useCallback(
    (blobs: Blob[]) => {
      if (!shooting.current) return; // They left just before the last one was ready.
      shooting.current = false;
      slide('down', () => {
        showPhotos(blobs);
        setScreen('pick');
      });
    },
    [showPhotos],
  );
  const noteTaken = useCallback(() => {
    allTaken.current = true;
  }, []);
  const retake = () =>
    slide('up', () => {
      showPhotos([]);
      clearPicks();
      setScreen('lobby');
    });

  const enterRoom = useCallback(
    (made: Room) => {
      const { screen: at, room: old } = now.current;
      // Saved after they'd already moved on: keep the change, but don't pull them along.
      if (at !== 'create') return setRoom((r) => (r?.seat && r.seat === made.seat ? made : r));
      if (old?.seat && old.seat !== made.seat) leaveRoom(old);
      if (made.host) draftRef.current = { size: made.size, title: made.title };
      adoptStrip.current = !!made.resumed && !old;
      history.replaceState(null, '', addressOf(made));
      slide('down', () => {
        setRoom(made);
        setInvite(null);
        setScreen(made.host && !adoptStrip.current ? 'layout' : 'lobby');
      });
    },
    [now],
  );

  /** Ends everything about this session, and shows the page for the current address. */
  const reset = useCallback(() => {
    if (now.current.room) {
      // The place now belongs to the other tab, so leave it alone.
      if (endingRef.current !== 'replaced') leaveRoom(now.current.room);
      draftRef.current = EMPTY_DRAFT;
    }
    shooting.current = false;
    const booth = isBooth();
    slide(booth ? 'down' : 'up', () => {
      setAsking(false);
      setNotice('');
      setRoom(null);
      setStart(null);
      setStrip(DEFAULT_STRIP);
      clearPicks();
      showPhotos([]);
      setInvite(codeIn());
      setScreen(booth ? 'create' : 'home');
    });
  }, [now, endingRef, showPhotos, clearPicks]);
  const goHome = () => {
    history.replaceState(null, '', HOME);
    reset();
  };
  const askToLeave = () => (room || photos.length ? setAsking(true) : goHome());
  const stay = useCallback(() => setAsking(false), []);

  // Pressing Back again, while it's asking, goes through.
  useBackButton(room && !asking ? addressOf(room) : null, () => setAsking(true), reset);
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, [screen]);

  const layout = layoutOf(strip.layout);
  // Picks beyond the current layout are kept, so trying a smaller one loses nothing.
  const shownPicks = useMemo(
    () => picks.filter((p) => p < photos.length).slice(0, layout.slots),
    [picks, photos, layout],
  );
  const caption = useMemo(() => stripCaption(room?.title, strip), [room?.title, strip, photos]);

  const openBooth = () => {
    if (!isBooth()) history.pushState(null, '', NEW_ROOM);
    go('down', 'create');
  };
  const { up, down } = useSteps({
    screen,
    canGoBack: !invite && !ending && (!room || room.host),
    paused: asking,
    go: (direction, to) => {
      // Nobody is photographed while they're away from the lobby.
      if (screen === 'lobby' && room?.seat) sayReady(false);
      go(direction, to);
    },
    openBooth,
    closeBooth: room ? null : goHome,
    picked: shownPicks.length === layout.slots,
  });

  const company = (lobby?.people.length ?? 0) > 1;
  const friendWaiting = !!lobby?.people.some((p) => p.ready && p.id !== shared.me);
  const strips = { photos, picks: shownPicks, layout, caption, friendWaiting, onRetake: retake, onLeave: askToLeave };
  const live = { shared, camera, cutout, onLeave: askToLeave };
  return (
    <>
      <video ref={camera.videoRef} className="camera" playsInline muted aria-hidden="true" tabIndex={-1} />
      {screen === 'home' && <Home onStart={openBooth} />}
      {screen === 'create' && (
        <Create
          invite={invite}
          draft={draftRef}
          room={room}
          company={company}
          onRoom={enterRoom}
          onHome={goHome}
          onUp={up}
          onDown={down}
          onLeave={askToLeave}
        />
      )}
      {screen === 'layout' && (
        <ChooseLayout
          title={room?.title ?? ''}
          strip={strip}
          onStrip={setStrip}
          onUp={up}
          onDown={down}
          onLeave={askToLeave}
        />
      )}
      {screen === 'lobby' && room && (
        <Lobby {...live} room={room} notice={notice} onReady={sayReady} onHome={goHome} onUp={up} />
      )}
      {screen === 'shoot' && start && (
        <Shoot {...live} start={start} onDone={finishShoot} onStop={stopShoot} onTaken={noteTaken} />
      )}
      {screen === 'pick' && (
        <Pick
          {...strips}
          onLayout={({ id }) => choose(picks, id)}
          onPick={(next) => choose(next, strip.layout)}
          onDone={() => go('down', 'result')}
        />
      )}
      {screen === 'result' && <Result {...strips} onBack={() => go('up', 'pick')} />}
      {asking && <LeaveToast inRoom={!!room?.seat && room.host} onStay={stay} onLeave={goHome} />}
    </>
  );
}
