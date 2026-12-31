import { useState } from 'react';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useTogetherSounds } from '../gameSounds';
import type { GameProps } from '../screens';
import { clock, useClock } from '../turns/useClock';
import { BigPicture } from './BigPicture';
import { Easel } from './Easel';
import { creditOf, Picture } from './Picture';
import type { Drawing } from './sheet';
import type { Sketch, Stroke } from './strokes';
import type { Drawer } from './Tools';

/** `strokes` are our own. The other person's only come once both are finished. */
export interface TogetherState extends Sketch {
  phase: 'ready' | 'squiggle' | 'draw' | 'show';
  way: 'both' | 'finish';
  turn: number;
  round: number;
  rounds: number;
  /** Who is ready to go on. */
  pressed: string[];
  endsAt: number | null;
  left: number;
  prompt?: string;
  pack?: string;
  /** Their squiggle, to make something of. */
  given?: Stroke[];
  drawings?: Drawing[];
}

const NAMES = { both: 'Both at once', finish: 'Finish mine' };

/** Both draw at the same time without seeing each other's page, and then see both. */
export function DrawTogether({
  shared,
  camera,
  onLeave,
  state,
  tools,
}: GameProps & { state: TogetherState; tools: Drawer }) {
  const { me, play, news } = shared;
  const { theirName, paused, who } = playersOf(news?.people ?? [], me);
  const { phase, way, turn, round, rounds, pressed, prompt, pack, given, drawings } = state;
  const seconds = useClock(shared, state);
  const drawing = phase === 'draw' || phase === 'squiggle',
    waiting = pressed.includes(me);
  useTogetherSounds(state, seconds);
  const status =
    phase === 'ready'
      ? NAMES[way]
      : phase === 'squiggle'
        ? 'Draw a quick squiggle'
        : phase === 'show'
          ? (drawings?.[0]?.prompt ?? 'Ta-da! What is it?')
          : (prompt ?? `Turn ${theirName}’s squiggle into something`);
  const go = (words: string) => (
    <div className="actions">
      {waiting ? (
        <p role="status">Waiting for {theirName}…</p>
      ) : (
        <>
          <button type="button" className="button primary" onClick={() => play({ type: 'done', turn })}>
            {words}
          </button>
          {pressed.length > 0 && (
            <p role="status">
              {theirName} is {drawing ? 'done' : 'ready'}
            </p>
          )}
        </>
      )}
    </div>
  );
  return (
    <GameFrame
      {...{ shared, camera, onLeave, status }}
      title="Draw and guess"
      busy={phase !== 'ready' || round > 0}
      aside={
        phase !== 'ready' && (
          <p className="turns-count">
            {round} of {rounds}
            {drawing && (
              <span className="turns-clock" role="timer" data-low={seconds <= 10 || undefined}>
                {clock(seconds)}
              </span>
            )}
          </p>
        )
      }
    >
      {phase === 'ready' && (
        <div className="game-card">
          {way === 'both' ? (
            <p>
              You both draw the same thing for a minute and a half, without seeing each other’s page. Then you see both.
              No winner, no mercy.
            </p>
          ) : (
            <p>
              You each draw a quick squiggle, and then you swap. Turn {theirName}’s into something, while {theirName}{' '}
              does the same with yours.
            </p>
          )}
          {go('I’m ready')}
        </div>
      )}
      {drawing && (
        <>
          {/* On its own line only where there's something to say, as the page needs the room. */}
          {pack && <p className="sr-only">From {pack}</p>}
          <Easel
            {...{ shared, state, tools, given }}
            mine
            plain={phase === 'squiggle'}
            paused={paused || shared.lost || waiting}
          />
          {given && !given.length ? (
            <p className="game-note">{theirName} left the page blank. Do whatever you like with it.</p>
          ) : null}
          {go('I’m done')}
        </>
      )}
      {phase === 'show' && (
        <>
          <Pair drawings={drawings ?? []} who={who} />
          {go(round < rounds ? 'Next one' : 'See them all')}
        </>
      )}
    </GameFrame>
  );
}

/** The two finished pages side by side, each of which opens big. */
function Pair({ drawings, who }: { drawings: Drawing[]; who: (id: string) => string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="gallery-pair">
        {drawings.map((d, i) => (
          <li key={d.by}>
            <button type="button" className="drawing-open" onClick={() => setOpen(i)}>
              <Picture drawing={d} label={`${creditOf(d, who)}${d.prompt ? `: ${d.prompt}` : ''}`} />
            </button>
            <span>{creditOf(d, who)}</span>
          </li>
        ))}
      </ul>
      {open !== null && drawings[open] && (
        <BigPicture drawings={drawings} at={open} who={who} onShow={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
