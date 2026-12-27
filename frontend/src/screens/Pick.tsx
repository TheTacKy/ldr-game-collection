import type { Photo } from '../App';
import { ConfirmButton } from '../components/ConfirmButton';
import { Strip } from '../components/Strip';
import { TopBar } from '../components/TopBar';
import { SLOT_COUNT, togglePick } from '../lib/picks';
import { formatDate, FRAMES } from '../lib/strip';

interface Props { photos: Photo[]; picks: number[]; onPick: (picks: number[]) => void; onDone: () => void; onRetake: () => void; onLeave: () => void }

export function Pick({ photos, picks, onPick, onDone, onRetake, onLeave }: Props) {
  const left = SLOT_COUNT - picks.length;
  return (
    <div className="page pick">
      <TopBar><ConfirmButton className="button small" label="Leave" confirm="Discard?" onConfirm={onLeave} /></TopBar>
      <main className="pick-main">
        <div className="pick-choose">
          <h1>Pick four</h1>
          <ul className="contact">
            {photos.map((photo, i) => {
              const slot = picks.indexOf(i);
              return (
                <li key={photo.url}>
                  <button type="button" aria-pressed={slot >= 0} disabled={slot < 0 && left === 0} onClick={() => onPick(togglePick(picks, i))}>
                    <img src={photo.url} alt={`Photo ${i + 1}`} />
                    {slot >= 0 && <span className="badge">{slot + 1}<span className="sr-only"> on the strip</span></span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="actions">
            <button type="button" className="button primary big" disabled={left > 0} onClick={onDone}>{left > 0 ? `Pick ${left} more` : 'Make my strip'}</button>
            <ConfirmButton label="Retake all photos" confirm="Discard and retake?" onConfirm={onRetake} />
          </div>
        </div>
        <Strip
          className="pick-strip" frame={FRAMES[0]!} caption={formatDate(new Date())}
          slots={Array.from({ length: SLOT_COUNT }, (_, i) => {
            const photo = photos[picks[i] ?? -1];
            return photo ? <img key={photo.url} src={photo.url} alt={`Slot ${i + 1}: photo ${picks[i]! + 1}`} /> : <span className="empty">{i + 1}</span>;
          })}
        />
      </main>
    </div>
  );
}
