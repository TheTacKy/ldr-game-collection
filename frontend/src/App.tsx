import { useCallback, useEffect, useRef, useState } from 'react';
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
  const photosRef = useRef<Photo[]>([]);

  const clearPhotos = useCallback(() => {
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    photosRef.current = [];
    setPhotos([]);
    setPicks([]);
  }, []);

  // The browser's Back button leaves the booth instead of the site.
  useEffect(() => {
    const onPop = () => {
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

  const goHome = () => {
    clearPhotos();
    history.replaceState(null, '', location.pathname);
    setScreen('home');
  };
  const start = () => {
    history.pushState(null, '', BOOTH_HASH);
    setScreen('booth');
  };
  const retake = () => { clearPhotos(); setScreen('booth'); };
  const finishShoot = useCallback((blobs: Blob[]) => {
    photosRef.current = blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }));
    setPhotos(photosRef.current);
    setScreen('pick');
  }, []);

  switch (screen) {
    case 'home': return <Home onStart={start} />;
    case 'booth': return <Booth onDone={finishShoot} onLeave={goHome} />;
    case 'pick': return <Pick photos={photos} picks={picks} onPick={setPicks} onDone={() => setScreen('result')} onRetake={retake} onLeave={goHome} />;
    case 'result': return <Result photos={photos} picks={picks} onBack={() => setScreen('pick')} onRetake={retake} onLeave={goHome} />;
  }
}
