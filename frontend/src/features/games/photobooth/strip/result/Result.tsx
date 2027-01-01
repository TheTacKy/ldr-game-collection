import { zipSync } from 'fflate';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { ConfirmButton } from '../../../../../shared/ui/ConfirmButton';
import { useTools } from '../../../drawing/Tools';
import { stripRatio } from '../Strip';
import { TopBar } from '../../../../../shared/ui/TopBar';
import { inWords, type Layout } from '../layouts';
import { Clip } from './Clip';
import type { DoodleBook } from './doodleBook';
import { Doodles, DoodleTools, SmallDoodles } from './Doodles';
import { LineField } from './LineField';
import { StripMap } from './StripMap';
import { useIsTall, useShare } from './useShare';
import { seen } from './view';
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
  /** What's drawn on the strip, and whether our marks can be sent. */
  book: DoodleBook;
  canDraw: boolean;
  /** Missing unless they chose to film one and this browser could. */
  clip: Blob | null;
  reactionBar: ReactNode;
  reactionLayer: ReactNode;
}

/** What the brush starts with, which shows on the narrowest strip too. */
const START_WIDTH = 24;
const STRIP_NAME = 'photobooth-strip.jpg';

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

export function Result({ note, book, canDraw, clip, ...news }: Props) {
  const { photos, picks, layout, frame, filter, line, lineIsTheirs, caption, onStyle, onBack, onRetake, onLeave } =
    useLastComplete(news);
  const [strip, setStrip] = useState<{ url: string; of: unknown[] } | null>(null);
  const [error, setError] = useState('');
  const ratio = stripRatio(layout, caption);
  const tools = useTools(START_WIDTH);
  // While the other one is changing the layout, there's nothing to draw on.
  const fits = useSyncExternalStore(book.subscribe, () => book.sheet) === layout.id;
  const [wantsToDraw, setWantsToDraw] = useState<boolean | null>(null);
  const drawing = !!wantsToDraw && fits;
  // Too narrow to draw on as a whole, so it's larger, and seen a part at a time. Each of them can look somewhere else.
  const isTall = useIsTall(ratio) && drawing;
  const frameRef = useRef<HTMLDivElement>(null),
    sheetRef = useRef<HTMLDivElement>(null);
  const share = useShare(frameRef, sheetRef);
  const [wantedTop, setTop] = useState(0);
  const top = isTall ? seen(wantedTop, share) : 0;
  const saving = useRef(false);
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

  async function saveStrip() {
    const doodles = book.on(layout.id);
    if (!strip || saving.current) return;
    if (!doodles.length) return save(strip.url, STRIP_NAME);
    saving.current = true;
    try {
      const chosen = picks.map((i) => photos[i]!.blob);
      const url = URL.createObjectURL(await composeStrip(chosen, layout, frame, caption, filter, doodles));
      save(url, STRIP_NAME);
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setError('The strip couldn’t be downloaded. Try again.');
    } finally {
      saving.current = false;
    }
  }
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

  const tooling = (
    <>
      <DoodleTools {...{ book, tools }} />
      <div className="actions">
        <button type="button" className="button primary" autoFocus onClick={() => setWantsToDraw(false)}>
          Done drawing
        </button>
        <p className="hint">You can both draw at once. Undo and clear only change your own marks.</p>
      </div>
    </>
  );
  return (
    <div className="page result">
      <TopBar title="Photobooth" onBack={onLeave} onUp={onBack} />
      <main
        className={`result-main${drawing ? ' is-drawing' : ratio < 0.45 ? ' is-narrow' : ''}${isTall ? ' is-tall' : ''}`}
        style={{ '--ratio': ratio } as CSSProperties}
      >
        {isTall && (
          <StripMap {...{ top, share }} onMove={setTop}>
            {strip && <img src={strip.url} alt="" draggable={false} />}
            <SmallDoodles {...{ book, layout, ratio }} />
          </StripMap>
        )}
        <div className="result-strip" ref={frameRef}>
          <div
            className="result-sheet"
            ref={sheetRef}
            style={{ transform: top ? `translateY(${-top * 100}%)` : undefined }}
          >
            {strip && <img src={strip.url} alt="Your photo strip" />}
            <Doodles {...{ book, layout, ratio, tools }} frame={frameRef} active={drawing && canDraw} />
          </div>
          {news.reactionLayer}
        </div>
        <div className={`result-side${clip && !drawing ? ' has-clip' : ''}`}>
          <h1>{drawing ? 'Draw on your strip' : 'Here’s your photo strip'}</h1>
          {drawing ? (
            tooling
          ) : (
            <>
              <fieldset className="options filters">
                <legend>Filter</legend>
                {FILTERS.map(({ id, name }) => (
                  <label className="choice" key={id}>
                    <input
                      type="radio"
                      name="filter"
                      checked={filter === id}
                      onChange={() => onStyle({ filter: id })}
                    />
                    <span>{name}</span>
                  </label>
                ))}
              </fieldset>
              <fieldset className="options frames">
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
              {clip && <Clip clip={clip} />}
              <div className="actions">
                <button type="button" className="button primary big" disabled={!current} onClick={saveStrip}>
                  Download strip
                </button>
                {fits && (
                  <button
                    type="button"
                    className="button"
                    autoFocus={wantsToDraw === false}
                    onClick={() => setWantsToDraw(true)}
                  >
                    Draw on it
                  </button>
                )}
                <button type="button" className="button" onClick={onBack}>
                  Change photos
                </button>
                {onRetake && (
                  <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />
                )}
              </div>
            </>
          )}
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
          {!drawing && (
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
          )}
        </div>
      </main>
    </div>
  );
}
