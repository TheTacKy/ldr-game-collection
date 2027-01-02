import { useEffect, useState } from 'react';
import { SCREENS } from './screens';

/** The page of the game that's on, or null while it's on its way. Those that may be next are downloaded early. */
export function useScreen(id: string | undefined, next: readonly (string | null | undefined)[]) {
  const [failed, setFailed] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const soon = next.filter(Boolean).join();
  useEffect(() => {
    // If this fails, it's tried again when the game starts.
    for (const one of soon.split(',')) SCREENS[one]?.load().catch(() => undefined);
  }, [soon]);
  useEffect(() => {
    if (!id || SCREENS[id]?.ready()) return;
    let wanted = true;
    setFailed(null);
    SCREENS[id]?.load().then(
      () => wanted && redraw((n) => n + 1),
      () => wanted && setFailed(id),
    );
    return () => {
      wanted = false;
    };
  }, [id]);
  return { Game: (id && SCREENS[id]?.ready()) || null, failed: !!id && failed === id };
}
