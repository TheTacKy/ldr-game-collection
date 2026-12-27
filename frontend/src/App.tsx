import { useCallback, useEffect, useRef, useState } from 'react';
import { LeaveToast } from './components/LeaveToast';
import { CLASSIC, type Layout } from './lib/layouts';
import { Booth } from './screens/Booth';
import { Home } from './screens/Home';
import { Pick } from './screens/Pick';
import { Result } from './screens/Result';

export interface Photo { blob: Blob; url: string }
type Screen = 'home' | 'booth' | 'pick' | 'result';
const BOOTH_HASH = '#booth';

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (location.hash === BOOTH_HASH ? 'booth' : 'home'));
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

  // The browser's Back button leaves the booth instead of the site. With photos
  // at stake it asks first; pressing Back again goes through.
  useEffect(() => {
    const onPop = () => {
      if (photosRef.current.length && !askingRef.current) {
        history.pushState(null, '', BOOTH_HASH);
        return setAsking(true);
      }
      setAsking(false);
      clearPhotos();
      setScreen(location.hash === BOOTH_HASH ? 'booth' : 'home');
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
    history.replaceState(null, '', location.pathname);
    setScreen('home');
  };
  const start = () => {
    history.pushState(null, '', BOOTH_HASH);
    setScreen('booth');
  };
  const retake = () => { clearPhotos(); setScreen('booth'); };
  const changeLayout = (next: Layout) => { setLayout(next); setPicks((p) => p.slice(0, next.slots)); };
  const finishShoot = useCallback((blobs: Blob[]) => {
    photosRef.current = blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }));
    setPhotos(photosRef.current);
    setScreen('pick');
  }, []);

  return (
    <>
      {screen === 'home' && <Home onStart={start} />}
      {screen === 'booth' && <Booth layout={layout} onLayout={changeLayout} onDone={finishShoot} onLeave={askToLeave} />}
      {screen === 'pick' && <Pick photos={photos} picks={picks} layout={layout} onLayout={changeLayout} onPick={setPicks} onDone={() => setScreen('result')} onRetake={retake} onLeave={askToLeave} />}
      {screen === 'result' && <Result photos={photos} picks={picks} layout={layout} onBack={() => setScreen('pick')} onRetake={retake} onLeave={askToLeave} />}
      {asking && screen !== 'home' && <LeaveToast onStay={stay} onLeave={goHome} />}
    </>
  );
}
