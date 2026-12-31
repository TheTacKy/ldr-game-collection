import { useEffect, useState } from 'react';
import { GameFrame } from '../frame/GameFrame';
import type { GameProps } from '../screens';
import { creditOf, Picture } from './Picture';
import { composeSheet, worthKeeping, type Drawing } from './sheet';

export interface GalleryState {
  phase: 'over';
  way: string;
  /** Everything drawn since this game was opened. */
  drawings: Drawing[];
  /** How many of those, at the end, are from the round that just finished. */
  fresh: number;
  /** Missing where nobody had to guess. */
  score?: number;
  encore: boolean;
  /** Where somebody had to guess: the last one, and whether this person may say it wasn’t guessed after all. */
  turn?: number;
  last?: { prompt: string } | null;
  canOops?: boolean;
}

/** The end of every way to play: a look back, and all the drawings to keep. */
export function Gallery({ shared, camera, onLeave, over, onUnsaved, state }: GameProps & { state: GalleryState }) {
  const { play, news, me } = shared;
  const { drawings, fresh, score, encore, turn, last, canOops } = state;
  const kept = worthKeeping(drawings).length;
  // The other person may be gone by the time this is needed.
  const [names] = useState(() => Object.fromEntries((news?.people ?? []).map((p) => [p.id, p.name])));
  const who = (id: string) => (id === me ? 'You' : (names[id] ?? 'The other person'));
  const [sheet, setSheet] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!kept) return;
    onUnsaved(true);
    return () => onUnsaved(false);
  }, [kept, onUnsaved]);
  useEffect(() => {
    if (!kept) return;
    let live = true,
      url = '';
    composeSheet(worthKeeping(drawings), names).then(
      (blob) => {
        if (live) setSheet((url = URL.createObjectURL(blob)));
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
      if (url) setTimeout(() => URL.revokeObjectURL(url), 10_000);
    };
  }, [drawings, kept, names]);

  return (
    <GameFrame
      {...{ shared, camera, onLeave }}
      title="Draw and guess"
      status={score === undefined ? 'Look what you made' : `You got ${score} together`}
      busy={kept > 0 && !saved && !over}
    >
      <div className="gallery">
        {!over && canOops && last && (
          <div className="turns-last">
            <p className="game-question">Yes! It was “{last.prompt}”</p>
            <button type="button" className="button small" onClick={() => play({ type: 'oops', turn })}>
              Not that one
            </button>
          </div>
        )}
        <div className="actions">
          {!over && (
            <button type="button" className="button primary" onClick={() => play({ type: 'again' })}>
              Play again
            </button>
          )}
          {!over && encore && (
            <button type="button" className="button" onClick={() => play({ type: 'encore' })}>
              Two more
            </button>
          )}
          {/* A link, because it should work while the other person is away and everything else waits. */}
          {sheet && (
            <a className="button gallery-save" href={sheet} download="our-drawings.jpg" onClick={() => setSaved(true)}>
              {kept === 1 ? 'Download the drawing' : `Download all ${kept} drawings`}
            </a>
          )}
          {failed && <p role="alert">The picture couldn’t be made. Take a screenshot instead.</p>}
        </div>
        <ol className="gallery-list">
          {drawings.slice(-fresh).map((drawing, i) => (
            <li key={i}>
              <Picture drawing={drawing} label={drawing.prompt ? `Drawing of ${drawing.prompt}` : 'Drawing'} />
              {drawing.prompt && <strong>{drawing.prompt}</strong>}
              <span className="game-note">
                {creditOf(drawing, who)}
                {drawing.got !== undefined && (drawing.got ? ' · got it' : ' · missed')}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </GameFrame>
  );
}
