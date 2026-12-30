import { useCallback, useEffect, useRef, useState } from 'react';

const KEEP = 'ldr-face';
function kept(): string | null {
  try {
    return sessionStorage.getItem(KEEP);
  } catch {
    return null; // Private windows may refuse.
  }
}

/** The face we wear in this room, kept in this tab only, so that a reload doesn't lose it. */
export function useMyFace() {
  const [face, setFace] = useState<Blob | null>(null);
  const latest = useRef<Blob | null>(null);
  useEffect(() => {
    const url = kept();
    if (url)
      fetch(url)
        .then((res) => res.blob())
        .then((blob) => setFace((now) => now ?? blob))
        .catch(() => undefined);
  }, []);
  const change = useCallback((next: Blob | null) => {
    setFace(next);
    latest.current = next;
    try {
      if (!next) return sessionStorage.removeItem(KEEP);
      const reader = new FileReader();
      reader.onload = () => {
        if (latest.current !== next) return; // Taken off again meanwhile.
        try {
          sessionStorage.setItem(KEEP, String(reader.result));
        } catch {
          /* Only a reload would lose it. */
        }
      };
      reader.readAsDataURL(next);
    } catch {
      /* The same. */
    }
  }, []);
  return [face, change] as const;
}
