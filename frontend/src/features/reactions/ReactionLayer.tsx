import { useEffect, useState, type CSSProperties } from 'react';
import type { SharedRoom } from '../room/useRoom';
import { added, REACTIONS, REACTIONS_ON, SHOW_MS, type Floating } from './reactions';
import './reactions.css';

/** Where each piece goes across the picture (%), when it sets off (s) and how big it is. Mostly to the sides. */
const PIECES = [
  [8, 0, 1],
  [86, 0.1, 1.2],
  [24, 0.35, 0.7],
  [70, 0.25, 0.8],
  [3, 0.55, 0.8],
  [93, 0.45, 0.9],
  [38, 0.15, 0.6],
  [60, 0.6, 0.65],
  [16, 0.7, 1.1],
  [78, 0.75, 1],
];
const CONFETTI = ['#e5484d', '#f5a524', '#30a46c', '#3b82f6', '#d6409f'];

interface Props {
  shared: SharedRoom;
  /** Whose reactions to show. Without it, either person's. */
  from?: string;
}

/** Floats reactions over whatever it's put inside. */
export function ReactionLayer({ shared, from }: Props) {
  const { hearReactions } = shared;
  const [floating, setFloating] = useState<Floating[]>([]);
  useEffect(() => {
    const timers = new Set<number>();
    let last = 0;
    const stop = hearReactions((sent) => {
      if (from && sent.from !== from) return;
      const key = ++last;
      setFloating((now) => added(now, { key, kind: sent.kind }));
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setFloating((now) => now.filter((f) => f.key !== key));
      }, SHOW_MS);
      timers.add(timer);
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
      setFloating([]);
    };
  }, [hearReactions, from]);

  if (!REACTIONS_ON) return null;
  return (
    <div className="reaction-layer" aria-hidden="true">
      {floating.map(({ key, kind }) => {
        const { symbol } = REACTIONS.find((r) => r.kind === kind)!;
        return (
          <div key={key} className={`reaction is-${kind}`}>
            <b>{symbol}</b>
            {PIECES.map(([x, delay, size], i) => (
              <i
                key={i}
                style={
                  {
                    '--x': `${x}%`,
                    '--delay': `${delay}s`,
                    '--size': size,
                    '--colour': CONFETTI[i % CONFETTI.length],
                  } as CSSProperties
                }
              >
                {kind !== 'confetti' && kind !== 'rain' && (kind === 'fireworks' ? '✨' : symbol)}
              </i>
            ))}
          </div>
        );
      })}
    </div>
  );
}
