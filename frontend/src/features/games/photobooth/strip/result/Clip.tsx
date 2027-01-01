import { useEffect, useState } from 'react';
import { clipName } from '../../../../../shared/lib/recording';

/** The moments before each flash. It's only on this device. */
export function Clip({ clip }: { clip: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const made = URL.createObjectURL(clip);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [clip]);
  if (!url) return null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <section className="clip" aria-label="Clip of the moments before each photo">
      <video src={url} muted loop playsInline controls autoPlay={!still} />
      <a className="button small" href={url} download={clipName('photobooth', clip.type)}>
        Download clip
      </a>
    </section>
  );
}
