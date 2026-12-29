import { useEffect, useState } from 'react';

/** An address for showing a face, or nothing without one. */
export function useFaceUrl(face: Blob | null | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!face) return setUrl(undefined);
    const made = URL.createObjectURL(face);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [face]);
  return url;
}
