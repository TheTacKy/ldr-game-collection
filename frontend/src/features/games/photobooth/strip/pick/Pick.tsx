import { useState, type CSSProperties, type ReactNode } from 'react';
import { ConfirmButton } from '../../../../../shared/ui/ConfirmButton';
import { HalvesDialog } from '../../ideas/HalvesDialog';
import type { Half } from '../../messages';
import { LayoutPicker } from '../LayoutPicker';
import { Strip, stripRatio } from '../Strip';
import { TopBar } from '../../../../../shared/ui/TopBar';
import { inWords, LAYOUTS, type Layout } from '../layouts';
import { togglePick } from './picks';
import type { Frame } from '../stripPicture';
import type { Photo } from '../result/usePhotos';

interface Props {
  photos: Photo[];
  picks: number[];
  layout: Layout;
  frame: Frame;
  caption: string[];
  /** What they were each acting out, where that differed. */
  halves: Half[];
  nameOf: (id: string) => string;
  /** Something to know about the room, or nothing. */
  note: string;
  onLayout: (layout: Layout) => void;
  onPick: (picks: number[]) => void;
  onDone: () => void;
  /** Missing once there is nobody to retake with. */
  onRetake?: () => void;
  /** Asks to take one again. Missing while that can't be done, or once has been asked. */
  onRetakeOne?: (photo: number) => void;
  /** Why it can't be done right now, or nothing. */
  noRetake: string;
  onLeave: () => void;
  reactionBar: ReactNode;
  reactionLayer: ReactNode;
}

export function Pick(props: Props) {
  const { photos, picks, layout, frame, caption, note, halves, nameOf } = props;
  const { onLayout, onPick, onDone, onRetake, onRetakeOne, noRetake, onLeave } = props;
  const [reading, setReading] = useState(false);
  const left = layout.slots - picks.length;
  return (
    <div className="page pick">
      <TopBar title="Photobooth" onBack={onLeave} />
      <main className="pick-main">
        <section className="pick-choose" aria-labelledby="pick-title">
          <div className="pick-top">
            <h1 id="pick-title">Pick {inWords(layout.slots)}</h1>
            {halves.length > 0 && (
              <button type="button" className="button" onClick={() => setReading(true)}>
                See both ideas
              </button>
            )}
          </div>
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
                  {onRetake && (
                    <button
                      type="button"
                      className="retake-one"
                      aria-label={`Retake this one, photo ${i + 1}`}
                      disabled={!onRetakeOne}
                      onClick={() => onRetakeOne?.(i)}
                    >
                      Retake this one
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="actions">
            <button type="button" className="button primary big" disabled={left > 0} onClick={onDone}>
              {left > 0 ? `Pick ${left} more` : 'Make my strip'}
            </button>
            {onRetake && <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />}
          </div>
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          {onRetake && noRetake && <p className="hint">You can’t retake a single one yet. {noRetake}</p>}
        </section>
        <section className="pick-preview" aria-label="Your photo strip">
          <LayoutPicker layouts={LAYOUTS.filter((l) => l.slots <= photos.length)} value={layout} onChange={onLayout} />
          <div className="stage" style={{ '--ratio': stripRatio(layout, caption) } as CSSProperties}>
            <Strip
              className="pick-strip"
              layout={layout}
              frame={frame}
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
            {props.reactionLayer}
          </div>
          {props.reactionBar}
        </section>
      </main>
      {reading && <HalvesDialog halves={halves} nameOf={nameOf} onClose={() => setReading(false)} />}
    </div>
  );
}
