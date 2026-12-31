import { zipSync } from 'fflate';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ConfirmButton } from '../../../../../shared/ui/ConfirmButton';
import { stripRatio } from '../Strip';
import { TopBar } from '../../../../../shared/ui/TopBar';
import { inWords, type Layout } from '../layouts';
import { LineField } from './LineField';
import type { StyleChange } from '../../messages';
import { FILTERS, type Filter } from '../filters';
import { composeStrip, FRAMES, type Frame } from '../stripPicture';
import type { Photo } from './usePhotos';

interface Props {
  photos: Photo[];
  picks: number[];
  layout: Layout;
  frame: Frame;
  filter: Filter;
  /** Their own words, and whether the other person wrote them. */
  line: string;
  lineIsTheirs: boolean;
  onStyle: (change: StyleChange) => void;
  caption: string[];
  /** Something to know about the room, or nothing. */
  note: string;
  onBack: () => void;
  /** Missing once there is nobody to retake with. */
  onRetake?: () => void;
  onLeave: () => void;
  reactionBar: ReactNode;
  reactionLayer: ReactNode;
}

function save(url: string, name: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}

/** While a friend is still changing the picks, the last whole strip stays, instead of one with holes. */
function useLastComplete<T extends Pick<Props, 'picks' | 'layout'>>(news: T): T {
  const { picks, layout } = news;
  const last = useRef({ picks, layout });
  if (picks.length === layout.slots) last.current = { picks, layout };
  return { ...news, ...last.current };
}

export function Result({ note, ...news }: Props) {
  const { photos, picks, layout, frame, filter, line, lineIsTheirs, caption, onStyle, onBack, onRetake, onLeave } =
    useLastComplete(news);
  const [strip, setStrip] = useState<{ url: string; of: unknown[] } | null>(null);
  const [error, setError] = useState('');
  const ratio = stripRatio(layout, caption);
  const current = !!strip && [photos, picks, layout, frame, caption, filter].every((part, i) => part === strip.of[i]);

  useEffect(() => {
    let live = true,
      url = '';
    composeStrip(
      picks.map((i) => photos[i]!.blob),
      layout,
      frame,
      caption,
      filter,
    ).then(
      (blob) => {
        if (live) {
          url = URL.createObjectURL(blob);
          setStrip({ url, of: [photos, picks, layout, frame, caption, filter] });
          setError('');
        }
      },
      () => {
        if (!live) return;
        setStrip(null); // The one before has the wrong frame or photos.
        setError('The strip couldn’t be made. Choose a frame colour to try again.');
      },
    );
    return () => {
      live = false;
      if (url) setTimeout(() => URL.revokeObjectURL(url), 10_000);
    };
  }, [photos, picks, layout, frame, caption, filter]);

  async function saveAll() {
    try {
      const files: Record<string, Uint8Array> = {};
      for (const [i, photo] of photos.entries())
        files[`photo-${i + 1}.jpg`] = new Uint8Array(await photo.blob.arrayBuffer());
      const url = URL.createObjectURL(
        new Blob([zipSync(files, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
      );
      save(url, 'photobooth-photos.zip');
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setError('The photos couldn’t be downloaded. Select each photo to save it instead.');
    }
  }

  return (
    <div className="page result">
      <TopBar title="Photobooth" onBack={onLeave} onUp={onBack} />
      <main className={`result-main${ratio < 0.45 ? ' is-narrow' : ''}`} style={{ '--ratio': ratio } as CSSProperties}>
        <div className="result-strip">
          {strip && <img src={strip.url} alt="Your photo strip" />}
          {news.reactionLayer}
        </div>
        <div className="result-side">
          <h1>Here’s your photo strip</h1>
          <fieldset className="options filters">
            <legend>Filter</legend>
            {FILTERS.map(({ id, name }) => (
              <label className="choice" key={id}>
                <input type="radio" name="filter" checked={filter === id} onChange={() => onStyle({ filter: id })} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="options">
            <legend>Frame colour</legend>
            {FRAMES.map((f) => (
              <label className="choice" key={f.id} title={f.name}>
                <input
                  type="radio"
                  name="frame"
                  checked={frame.id === f.id}
                  onChange={() => onStyle({ frame: f.id })}
                />
                <span className="swatch" style={{ background: f.colour }}>
                  <span className="sr-only">{f.name}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <LineField line={line} theirs={lineIsTheirs} onLine={(line) => onStyle({ line })} />
          <div className="actions">
            <button
              type="button"
              className="button primary big"
              disabled={!current}
              onClick={() => strip && save(strip.url, 'photobooth-strip.jpg')}
            >
              Download strip
            </button>
            <button type="button" className="button" onClick={onBack}>
              Change photos
            </button>
            {onRetake && <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />}
          </div>
          {news.reactionBar}
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          {error && (
            <p className="hint" role="alert">
              {error}
            </p>
          )}
          <section className="all-photos">
            <div className="all-photos-top">
              <h2>All {inWords(photos.length)} photos</h2>
              <button type="button" className="button small" onClick={saveAll}>
                Download all {inWords(photos.length)}
              </button>
            </div>
            <ul style={{ '--count': photos.length } as CSSProperties}>
              {photos.map((p, i) => (
                <li key={p.url}>
                  <a href={p.url} download={`photo-${i + 1}.jpg`} aria-label={`Download photo ${i + 1}`}>
                    <img src={p.url} alt="" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
