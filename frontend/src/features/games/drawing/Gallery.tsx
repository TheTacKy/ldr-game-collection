import { useEffect, useState } from 'react';
import { GameFrame } from '../frame/GameFrame';
import type { GameProps } from '../screens';
import { outcome } from '../turns/words';
import { BigPicture } from './BigPicture';
import { creditOf, Picture } from './Picture';
import { composeSheet, downloadWords, worthKeeping, type Drawing } from './sheet';
import { useSteady } from './useSteady';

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
  canOops?: boolean;
  oopsPrompt?: string | null;
}

/** The end of every way to play: a look back, and all the drawings to keep. */
export function Gallery({ shared, camera, onLeave, over, onUnsaved, state }: GameProps & { state: GalleryState }) {
  const { play, news, me } = shared;
  const { fresh, score, encore, turn, canOops, oopsPrompt } = state;
  const drawings = useSteady(state.drawings);
  const latest = drawings.slice(-fresh);
  /** Which picture is being looked at closely. */
  const [open, setOpen] = useState<number | null>(null);
  const kept = worthKeeping(drawings).length;
  const download = downloadWords(drawings, fresh);
  // The other person may be gone by the time this is needed.
  const [names] = useState(() => Object.fromEntries((news?.people ?? []).map((p) => [p.id, p.name])));
  const who = (id: string) => (id === me ? 'You' : (names[id] ?? 'The other person'));
  const [sheet, setSheet] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!kept) return;
    onUnsaved('Drawings you haven’t downloaded will be lost.');
    return () => onUnsaved('');
  }, [kept, onUnsaved]);
  useEffect(() => {
    if (!kept) return;
    const stop = new AbortController();
    let url = '';
    composeSheet(worthKeeping(drawings), names, stop.signal).then(
      (blob) => {
        if (!stop.signal.aborted) setSheet((url = URL.createObjectURL(blob)));
      },
      () => !stop.signal.aborted && setFailed(true),
    );
    return () => {
      stop.abort();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 10_000);
    };
  }, [drawings, kept, names]);

  return (
    <GameFrame
      {...{ shared, camera, onLeave, over }}
      title="Draw and guess"
      status={score === undefined ? 'Look what you made' : `You got ${score} together`}
      busy={kept > 0 && !saved && !over}
    >
      <div className="gallery">
        {!over && canOops && (
          <div className="turns-last">
            <p className="game-question">Yes! It was “{oopsPrompt}”</p>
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
          {sheet && download && (
            <a className="button gallery-save" href={sheet} download="our-drawings.jpg" onClick={() => setSaved(true)}>
              {download.button}
            </a>
          )}
          {sheet && download?.note && <p className="game-note">{download.note}</p>}
          {failed && <p role="alert">The picture couldn’t be made. Take a screenshot instead.</p>}
        </div>
        <ol className="gallery-list" data-many={latest.length > 8 || undefined}>
          {latest.map((drawing, i) => (
            <li key={i}>
              <button type="button" className="drawing-open" onClick={() => setOpen(i)}>
                <Picture drawing={drawing} label={drawing.prompt ? `Drawing of ${drawing.prompt}` : 'Drawing'} />
              </button>
              {drawing.prompt && <strong>{drawing.prompt}</strong>}
              <span className="game-note">
                {creditOf(drawing, who)}
                {drawing.got !== undefined && ` · ${outcome(drawing.got)}`}
              </span>
            </li>
          ))}
        </ol>
        {open !== null && latest[open] && (
          <BigPicture drawings={latest} at={open} who={who} onShow={setOpen} onClose={() => setOpen(null)} />
        )}
      </div>
    </GameFrame>
  );
}
