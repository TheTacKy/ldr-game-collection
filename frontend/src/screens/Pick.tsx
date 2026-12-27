import type { Photo } from '../App';
import type { CSSProperties } from 'react';
import { ConfirmButton } from '../components/ConfirmButton';
import { LayoutPicker } from '../components/LayoutPicker';
import { Strip, stripRatio } from '../components/Strip';
import { TopBar } from '../components/TopBar';
import { inWords, LAYOUTS, type Layout } from '../lib/layouts';
import { togglePick } from '../lib/picks';
import { formatDate, FRAMES } from '../lib/strip';

interface Props { photos: Photo[]; picks: number[]; layout: Layout; onLayout: (layout: Layout) => void; onPick: (picks: number[]) => void; onDone: () => void; onRetake: () => void; onLeave: () => void }

export function Pick({ photos, picks, layout, onLayout, onPick, onDone, onRetake, onLeave }: Props) {
  const left = layout.slots - picks.length;
  return (
    <div className="page pick">
      <TopBar onTitle={onLeave}><button type="button" className="button small" onClick={onLeave}>Leave</button></TopBar>
      <main className="pick-main" style={{ '--ratio': stripRatio(layout) } as CSSProperties}>
        <div className="pick-choose">
          <h1>Pick {inWords(layout.slots)}</h1>
          <ul className={`contact${photos.length > 6 ? ' is-many' : ''}`} style={{ '--columns': Math.ceil(photos.length / 2) } as CSSProperties}>
            {photos.map((photo, i) => {
              const slot = picks.indexOf(i);
              return (
                <li key={photo.url}>
                  <button type="button" aria-pressed={slot >= 0} disabled={slot < 0 && left === 0 && layout.slots > 1} onClick={() => onPick(togglePick(picks, i, layout.slots))}>
                    <img src={photo.url} alt={`Photo ${i + 1}`} />
                    {slot >= 0 && <span className="badge">{slot + 1}<span className="sr-only"> on the strip</span></span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <LayoutPicker layouts={LAYOUTS.filter((l) => l.slots <= photos.length)} value={layout} onChange={onLayout} />
          <div className="actions">
            <button type="button" className="button primary big" disabled={left > 0} onClick={onDone}>{left > 0 ? `Pick ${left} more` : 'Make my strip'}</button>
            <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />
          </div>
        </div>
        <Strip
          className="pick-strip" layout={layout} frame={FRAMES[0]!} caption={formatDate(new Date())}
          slots={Array.from({ length: layout.slots }, (_, i) => {
            const photo = photos[picks[i] ?? -1];
            return photo ? <img key={photo.url} src={photo.url} alt={`Slot ${i + 1}: photo ${picks[i]! + 1}`} /> : <span className="empty">{i + 1}</span>;
          })}
        />
      </main>
    </div>
  );
}
