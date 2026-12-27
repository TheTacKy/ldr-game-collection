import type { CSSProperties } from 'react';
import { ConfirmButton } from '../components/ConfirmButton';
import { LayoutPicker } from '../components/LayoutPicker';
import { Strip, stripRatio } from '../components/Strip';
import { TopBar } from '../components/TopBar';
import { inWords, LAYOUTS, type Layout } from '../lib/layouts';
import { togglePick } from '../lib/picks';
import { FRAMES } from '../lib/strip';
import type { Photo } from '../lib/usePhotos';

interface Props {
  photos: Photo[];
  picks: number[];
  layout: Layout;
  caption: string[];
  friendWaiting: boolean;
  onLayout: (layout: Layout) => void;
  onPick: (picks: number[]) => void;
  onDone: () => void;
  onRetake: () => void;
  onLeave: () => void;
}

export function Pick({
  photos,
  picks,
  layout,
  caption,
  friendWaiting,
  onLayout,
  onPick,
  onDone,
  onRetake,
  onLeave,
}: Props) {
  const left = layout.slots - picks.length;
  return (
    <div className="page pick">
      <TopBar onLeave={onLeave} />
      <main className="pick-main">
        <section className="pick-choose" aria-labelledby="pick-title">
          <h1 id="pick-title">Pick {inWords(layout.slots)}</h1>
          <ul
            className="contact"
            style={{ '--columns': photos.length > 6 ? 4 : 3 } as CSSProperties}
            data-many={photos.length > 6 || undefined}
          >
            {photos.map((photo, i) => {
              const slot = picks.indexOf(i);
              return (
                <li key={photo.url}>
                  <button
                    type="button"
                    aria-pressed={slot >= 0}
                    disabled={slot < 0 && left === 0 && layout.slots > 1}
                    onClick={() => onPick(togglePick(picks, i, layout.slots))}
                  >
                    <img src={photo.url} alt={`Photo ${i + 1}`} />
                    {slot >= 0 && (
                      <span className="badge">
                        {slot + 1}
                        <span className="sr-only"> on the strip</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="actions">
            <button type="button" className="button primary big" disabled={left > 0} onClick={onDone}>
              {left > 0 ? `Pick ${left} more` : 'Make my strip'}
            </button>
            <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />
          </div>
          {friendWaiting && (
            <p className="hint" role="status">
              A friend is ready to retake.
            </p>
          )}
        </section>
        <section className="pick-preview" aria-label="Your photo strip">
          <LayoutPicker layouts={LAYOUTS.filter((l) => l.slots <= photos.length)} value={layout} onChange={onLayout} />
          <div className="stage" style={{ '--ratio': stripRatio(layout, caption) } as CSSProperties}>
            <Strip
              className="pick-strip"
              layout={layout}
              frame={FRAMES[0]!}
              caption={caption}
              slots={Array.from({ length: layout.slots }, (_, i) => {
                const photo = photos[picks[i] ?? -1];
                return photo ? (
                  <img key={photo.url} src={photo.url} alt={`Slot ${i + 1}: photo ${picks[i]! + 1}`} />
                ) : (
                  <span className="empty">{i + 1}</span>
                );
              })}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
