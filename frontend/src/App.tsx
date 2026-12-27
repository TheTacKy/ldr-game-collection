import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LeaveToast } from './components/LeaveToast';
import { CLASSIC, type Layout } from './lib/layouts';
import { holdRoom, type Room } from './lib/room';
import { stripCaption } from './lib/strip';
import { Booth } from './screens/Booth';
import { CreateRoom } from './screens/CreateRoom';
import { Home } from './screens/Home';
import { Pick } from './screens/Pick';
import { Result } from './screens/Result';

export interface Photo { blob: Blob; url: string }
type Screen = 'home' | 'room' | 'booth' | 'pick' | 'result';
const BOOTH_HASH = '#booth';

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (location.hash === BOOTH_HASH ? 'room' : 'home'));
  const [room, setRoom] = useState<Room | null>(null);
  const roomRef = useRef<Room | null>(null);
  roomRef.current = room;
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

  useEffect(() => (room ? holdRoom(room) : undefined), [room]);
  const caption = useMemo(() => stripCaption(room?.title), [room, photos]);

  // The browser's Back button leaves the booth instead of the site. With a room
  // or photos at stake it asks first; pressing Back again goes through.
  useEffect(() => {
    const onPop = () => {
      if ((photosRef.current.length || roomRef.current) && !askingRef.current) {
        history.pushState(null, '', BOOTH_HASH);
        return setAsking(true);
      }
      setAsking(false);
      clearPhotos();
      setRoom(null);
      setScreen(location.hash === BOOTH_HASH ? 'room' : 'home');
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

  useEffect(() => { scrollTo(0, 0); }, [screen]);

  const stay = useCallback(() => setAsking(false), []);
  const askToLeave = useCallback(() => setAsking(true), []);
  const goHome = () => {
    setAsking(false);
    clearPhotos();
    setRoom(null);
    history.replaceState(null, '', location.pathname);
    setScreen('home');
  };
  const start = () => {
    history.pushState(null, '', BOOTH_HASH);
    setScreen('room');
  };
  const retake = () => { clearPhotos(); setScreen('booth'); };
  // Picks beyond the current layout are kept, so trying a smaller one loses nothing.
  const picksShown = useMemo(() => picks.slice(0, layout.slots), [picks, layout]);
  const finishShoot = useCallback((blobs: Blob[]) => {
    photosRef.current = blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }));
    setPhotos(photosRef.current);
    setScreen('pick');
  }, []);

  return (
    <>
      {screen === 'home' && <Home onStart={start} />}
      {screen === 'room' && <CreateRoom onCreated={(made) => { setRoom(made); setScreen('booth'); }} onSkip={() => setScreen('booth')} onLeave={goHome} />}
      {screen === 'booth' && <Booth title={room?.title} layout={layout} onLayout={setLayout} onDone={finishShoot} onLeave={askToLeave} />}
      {screen === 'pick' && <Pick photos={photos} picks={picksShown} layout={layout} caption={caption} onLayout={setLayout} onPick={setPicks} onDone={() => setScreen('result')} onRetake={retake} onLeave={askToLeave} />}
      {screen === 'result' && <Result photos={photos} picks={picksShown} layout={layout} caption={caption} onBack={() => setScreen('pick')} onRetake={retake} onLeave={askToLeave} />}
      {asking && screen !== 'home' && <LeaveToast inRoom={!!room} onStay={stay} onLeave={goHome} />}
    </>
  );
}
