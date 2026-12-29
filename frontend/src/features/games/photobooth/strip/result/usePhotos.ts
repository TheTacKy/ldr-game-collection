import { useCallback, useEffect, useRef, useState } from 'react';

export interface Photo {
  blob: Blob;
  url: string;
}

/** The finished photos. They only live in this tab. */
export function usePhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const urls = useRef<string[]>([]);
  const show = useCallback((blobs: Blob[]) => {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    const next = blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }));
    urls.current = next.map((p) => p.url);
    setPhotos(next);
  }, []);

  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  // Warn before a reload throws them away.
  useEffect(() => {
    if (!photos.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [photos.length]);
  return [photos, show] as const;
}
