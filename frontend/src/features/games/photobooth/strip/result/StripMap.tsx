import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { keyMove, seen } from './view';

interface Props {
  /** Where the part in sight begins and how much that is, as shares of the strip's height. */
  top: number;
  share: number;
  onMove: (top: number) => void;
  /** The whole strip. */
  children: ReactNode;
}

/** The whole of a tall strip, small, with a frame around the part that's in sight. Click, drag or press keys to move. */
export function StripMap({ top, share, onMove, children }: Props) {
  const point = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.buttons & 1)) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    onMove(seen((e.clientY - box.top) / box.height - share / 2, share));
  };
  const press = (e: KeyboardEvent) => {
    const next = e.ctrlKey || e.metaKey || e.altKey ? null : keyMove(e.key, top, share);
    if (next === null) return;
    e.preventDefault();
    onMove(next);
  };
  const down = share < 1 ? Math.round((top / (1 - share)) * 100) : 0;
  return (
    <div
      className="strip-map"
      role="slider"
      tabIndex={0}
      title="Click or drag to move along the strip"
      aria-label="Part of the strip to draw on"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={down}
      aria-valuetext={down === 0 ? 'Top' : down === 100 ? 'Bottom' : `${down}% down`}
      onPointerDown={point}
      onPointerMove={point}
      onKeyDown={press}
      onWheel={(e) => onMove(seen(top + (e.deltaY * (e.deltaMode ? 30 : 1) * share) / 500, share))}
    >
      {children}
      <i style={{ top: `${top * 100}%`, height: `${share * 100}%` }} />
    </div>
  );
}
