import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EMPTY_DRAFT, ROOM_FORM } from './components/CreateRoom';
import { LeaveToast } from './components/LeaveToast';
import { CLASSIC, LAYOUTS, type Layout } from './lib/layouts';
import { invitedTo, linkRoom, type Lobby, type Room, type RoomLink } from './lib/room';
import { slide, type Direction } from './lib/slide';
import { stripCaption } from './lib/strip';
import { releaseCamera } from './lib/useCamera';
import { useScrollSteps } from './lib/useScrollSteps';
import { Booth, type Stage } from './screens/Booth';
import { Home } from './screens/Home';
import { Pick } from './screens/Pick';
import { Result } from './screens/Result';

export interface Photo { blob: Blob; url: string }
type Screen = 'home' | Stage | 'pick' | 'result';
const IN_ROOM: Screen[] = ['create', 'layout', 'lobby'];
const BOOTH_HASH = '#booth';
const startsInBooth = () => location.hash === BOOTH_HASH || !!invitedTo();

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (startsInBooth() ? 'create' : 'home'));
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [invite, setInvite] = useState(invitedTo);
  const [room, setRoom] = useState<Room | null>(null);
  const roomRef = useRef<Room | null>(null);
  roomRef.current = room;
  const linkRef = useRef<RoomLink | null>(null);
  const draftRef = useRef(EMPTY_DRAFT);
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [layout, setLayout] = useState<Layout>(CLASSIC);
  const [asking, setAsking] = useState(false);
  const askingRef = useRef(false);
  askingRef.current = asking;
  const photosRef = useRef<Photo[]>([]);

  const clearPhotos = useCallback(() => {
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    photosRef.current = [];
    setPhotos([]);
    setPicks([]);
  }, []);

  const startShoot = useCallback(() => slide('down', () => { setReady(false); setScreen('shoot'); }), []);

  // Changing a room's details keeps `hosted` the same, so the connection stays up.
  const hosted = room?.hosted;
  // Everybody follows the lobby, and it moves on by itself once all are ready.
  useEffect(() => {
    setLobby(null); setReady(false); setClosed(false);
    if (!hosted) return;
    let round = hosted.round;
    const link = linkRoom(hosted, (now) => {
      setLobby(now);
      const isHost = roomRef.current?.host;
      if (!isHost) setRoom((r) => (r && r.title !== now.title ? { ...r, title: now.title } : r));
      if (screenRef.current === 'lobby' && !isHost) setLayout(LAYOUTS.find((l) => l.id === now.layout) ?? CLASSIC);
      if (now.round === round) return;
      round = now.round;
      if (IN_ROOM.includes(screenRef.current)) startShoot();
    }, () => { setClosed(true); setReady(false); });
    linkRef.current = link;
    return () => { linkRef.current = null; link.close(); };
  }, [hosted, startShoot]);
  useEffect(() => { if (IN_ROOM.includes(screen) && room?.host) linkRef.current?.say({ layout: layout.id }); }, [room, screen, layout]);
  useEffect(() => { if (!room) releaseCamera(); }, [room]);
  const sayReady = useCallback((now: boolean) => {
    if (now && !roomRef.current?.hosted) return startShoot();
    setReady(now);
    linkRef.current?.say({ ready: now });
  }, [startShoot]);
  const caption = useMemo(() => stripCaption(room?.title), [room, photos]);

  // The browser's Back button leaves the booth instead of the site. With a room
  // or photos at stake it asks first; pressing Back again goes through.
  useEffect(() => {
    const onPop = () => {
      if ((photosRef.current.length || roomRef.current) && !askingRef.current) {
        history.pushState(null, '', BOOTH_HASH);
        return setAsking(true);
      }
      const inBooth = startsInBooth();
      slide(inBooth ? 'down' : 'up', () => {
        setAsking(false);
        clearPhotos();
        setRoom(null);
        setInvite(invitedTo());
        setScreen(inBooth ? 'create' : 'home');
      });
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [clearPhotos]);

  // Photos only live in this tab, so warn before a reload throws them away.
  useEffect(() => {
    if (!photos.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [photos.length]);

  useLayoutEffect(() => { scrollTo(0, 0); }, [screen]);

  const stay = useCallback(() => setAsking(false), []);
  const goHome = () => {
    history.replaceState(null, '', location.pathname);
    if (roomRef.current) draftRef.current = EMPTY_DRAFT;
    slide('up', () => {
      setAsking(false);
      clearPhotos();
      setRoom(null);
      setInvite(null);
      setScreen('home');
    });
  };
  const askToLeave = () => (room || photos.length ? setAsking(true) : goHome());
  const start = () => {
    if (location.hash !== BOOTH_HASH) history.pushState(null, '', BOOTH_HASH);
    slide('down', () => setScreen('create'));
  };
  const enterLobby = useCallback((made: Room) => {
    // Saved after they'd already moved on: keep the change, but don't pull them along.
    if (screenRef.current !== 'create') return setRoom((now) => (now?.hosted && now.hosted === made.hosted ? made : now));
    if (made.host) draftRef.current = { size: made.size, title: made.title, password: made.password ?? draftRef.current.password };
    slide('down', () => { setRoom(made); setScreen(made.host ? 'layout' : 'lobby'); });
  }, []);
  const stopShoot = useCallback(() => slide('up', () => setScreen('lobby')), []);
  const retake = () => slide('up', () => { clearPhotos(); setScreen('lobby'); });
  // Picks beyond the current layout are kept, so trying a smaller one loses nothing.
  const picksShown = useMemo(() => picks.slice(0, layout.slots), [picks, layout]);
  const finishShoot = useCallback((blobs: Blob[]) => {
    photosRef.current = blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }));
    slide('down', () => { setPhotos(photosRef.current); setScreen('pick'); });
  }, []);

  // Where scrolling, or the Back up button, leads from here. Photos only ever start with Ready.
  const canGoUp = !closed && !invite && (IN_ROOM.includes(screen) || screen === 'result');
  const step = (direction: Direction) => {
    if (asking) return;
    const go = (to: Screen) => slide(direction, () => setScreen(to));
    if (direction === 'up') {
      if (!canGoUp) return;
      if (screen === 'create') return room ? go('home') : goHome();
      if (screen === 'layout') return go('create');
      if (screen === 'result') return go('pick');
      sayReady(false); // Nobody should be photographed while they're away from the lobby.
      return go('layout');
    }
    if (screen === 'home') return start();
    if (screen === 'create') return (document.getElementById(ROOM_FORM) as HTMLFormElement | null)?.requestSubmit();
    if (screen === 'layout') return go('lobby');
    if (screen === 'pick' && picksShown.length === layout.slots) go('result');
  };
  useScrollSteps(step);

  return (
    <>
      {screen === 'home' && <Home onStart={start} />}
      {(screen === 'create' || screen === 'layout' || screen === 'lobby' || screen === 'shoot') && <Booth onUp={canGoUp ? () => step('up') : undefined} onDown={() => step('down')} draft={draftRef} stage={screen} room={room} invite={invite} lobby={lobby} ready={ready} closed={closed} onRoom={enterLobby} onHome={goHome} onReady={sayReady} onStop={stopShoot} layout={layout} onLayout={setLayout} onDone={finishShoot} onLeave={askToLeave} />}
      {screen === 'pick' && <Pick photos={photos} picks={picksShown} layout={layout} caption={caption} onLayout={setLayout} onPick={setPicks} onDone={() => slide('down', () => setScreen('result'))} onRetake={retake} onLeave={askToLeave} />}
      {screen === 'result' && <Result photos={photos} picks={picksShown} layout={layout} caption={caption} onBack={() => slide('up', () => setScreen('pick'))} onRetake={retake} onLeave={askToLeave} />}
      {asking && <LeaveToast inRoom={!!room?.hosted && room.host} onStay={stay} onLeave={goHome} />}
    </>
  );
}
