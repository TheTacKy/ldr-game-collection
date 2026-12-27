import { zipSync } from 'fflate';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { Photo } from '../App';
import { ConfirmButton } from '../components/ConfirmButton';
import { stripRatio } from '../components/Strip';
import { TopBar } from '../components/TopBar';
import { inWords, type Layout } from '../lib/layouts';
import { composeStrip, formatDate, FRAMES } from '../lib/strip';

interface Props { photos: Photo[]; picks: number[]; layout: Layout; onBack: () => void; onRetake: () => void; onLeave: () => void }

function save(url: string, name: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}

export function Result({ photos, picks, layout, onBack, onRetake, onLeave }: Props) {
  const [frame, setFrame] = useState(FRAMES[0]!);
  const [stripUrl, setStripUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const caption = useMemo(() => formatDate(new Date()), []);
  const ratio = stripRatio(layout);

  useEffect(() => {
    let live = true, url = '';
    composeStrip(picks.map((i) => photos[i]!.blob), layout, frame, caption).then(
      (blob) => { if (live) { url = URL.createObjectURL(blob); setStripUrl(url); setError(''); } },
      () => live && setError('The strip couldn’t be made. Choose a frame colour to try again.'),
    );
    return () => { live = false; if (url) setTimeout(() => URL.revokeObjectURL(url), 10_000); };
  }, [photos, picks, layout, frame, caption]);

  async function saveAll() {
    try {
      const files: Record<string, Uint8Array> = {};
      for (const [i, photo] of photos.entries()) files[`photo-${i + 1}.jpg`] = new Uint8Array(await photo.blob.arrayBuffer());
      const url = URL.createObjectURL(new Blob([zipSync(files, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }));
      save(url, 'photobooth-photos.zip');
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch { setError('The photos couldn’t be downloaded. Select each photo to save it instead.'); }
  }

  return (
    <div className="page result">
      <TopBar onTitle={onLeave}><button type="button" className="button small" onClick={onLeave}>Leave</button></TopBar>
      <main className={`result-main${ratio < 0.45 ? ' is-narrow' : ''}`} style={{ '--ratio': ratio } as CSSProperties}>
        <div className="result-strip">
          {stripUrl && <img src={stripUrl} alt="Your photo strip" />}
        </div>
        <div className="result-side">
          <h1>Here’s your photo strip</h1>
          <fieldset className="options">
            <legend>Frame colour</legend>
            {FRAMES.map((f) => (
              <label className="choice" key={f.id} title={f.name}>
                <input type="radio" name="frame" checked={frame.id === f.id} onChange={() => setFrame(f)} />
                <span className="swatch" style={{ background: f.colour }}><span className="sr-only">{f.name}</span></span>
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <button type="button" className="button primary big" disabled={!stripUrl} onClick={() => stripUrl && save(stripUrl, 'photobooth-strip.jpg')}>Download strip</button>
            <button type="button" className="button" onClick={onBack}>Change photos</button>
            <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />
          </div>
          {error && <p className="hint" role="alert">{error}</p>}
          <section className="all-photos">
            <h2>All {inWords(photos.length)} photos</h2>
            <ul>{photos.map((p, i) => <li key={p.url}><a href={p.url} download={`photo-${i + 1}.jpg`} aria-label={`Download photo ${i + 1}`}><img src={p.url} alt="" /></a></li>)}</ul>
            <button type="button" className="button" onClick={saveAll}>Download all {inWords(photos.length)}</button>
          </section>
        </div>
      </main>
    </div>
  );
}
