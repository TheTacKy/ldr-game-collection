import { useState } from 'react';
import type { Stroke } from './strokes';

const COLORS = [
  { name: 'Black', value: '#1c1e20' },
  { name: 'Red', value: '#c8372d' },
  { name: 'Blue', value: '#1f62b5' },
  { name: 'Green', value: '#2a7f45' },
  { name: 'Yellow', value: '#e6a817' },
  { name: 'Pink', value: '#ee7fae' },
  { name: 'Purple', value: '#7b4bb0' },
  { name: 'Brown', value: '#86542f' },
] as const;
const WIDTHS = [
  { name: 'Thin', value: 10 },
  { name: 'Thick', value: 34 },
  { name: 'Eraser', value: 80 },
] as const;
/** Where the eraser is among the widths. */
const ERASER = 2;

/** What somebody draws with. Kept for the whole game, so that the next page starts with the same. */
export function useTools() {
  const [color, setColor] = useState(0);
  const [width, setWidth] = useState(0);
  /** A click starts a line and another one ends it, instead of holding the button down. */
  const [clicks, setClicks] = useState(false);
  /** What the next stroke is drawn with. */
  const pen: Omit<Stroke, 'points'> = {
    tool: width === ERASER ? 'eraser' : 'brush',
    color: COLORS[color]!.value,
    width: WIDTHS[width]!.value,
    alpha: 100,
  };
  return {
    color,
    width,
    clicks,
    pen,
    setWidth,
    setClicks,
    setColor(next: number) {
      setColor(next);
      if (width === ERASER) setWidth(0);
    },
  };
}
export type Drawer = ReturnType<typeof useTools>;

interface Props {
  tools: Drawer;
  /** For a squiggle, which is always one black line. */
  plain?: boolean;
  /** Whether there's nothing to undo. */
  untouched: boolean;
  /** Whether there's nothing to see. */
  empty: boolean;
  full: boolean;
  onTakeBack: (type: 'undo' | 'clear') => void;
}

export function Tools({ tools, plain, untouched, empty, full, onTakeBack }: Props) {
  const { color, width, clicks, setColor, setWidth, setClicks } = tools;
  return (
    <div className="easel-tools">
      {!plain && (
        <>
          <fieldset className="options">
            <legend className="sr-only">Colour</legend>
            {COLORS.map(({ name, value }, i) => (
              <label key={name} className="choice" title={name}>
                <input
                  type="radio"
                  name="color"
                  aria-label={name}
                  checked={color === i && width !== ERASER}
                  onChange={() => setColor(i)}
                />
                <span className="swatch" style={{ background: value }} />
              </label>
            ))}
          </fieldset>
          <fieldset className="options">
            <legend className="sr-only">Line</legend>
            {WIDTHS.map(({ name, value }, i) => (
              <label key={name} className={i === ERASER ? 'choice easel-eraser' : 'choice'} title={name}>
                <input type="radio" name="width" aria-label={name} checked={width === i} onChange={() => setWidth(i)} />
                <span>{i === ERASER ? name : <i className="easel-dot" style={{ width: value * 0.7 }} />}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      <button
        type="button"
        className="button small"
        title="Undo (Ctrl+Z)"
        disabled={untouched}
        onClick={() => onTakeBack('undo')}
      >
        Undo
      </button>
      <button type="button" className="button small" disabled={empty} onClick={() => onTakeBack('clear')}>
        Clear
      </button>
      <label className="easel-clicks" title="For trackpads: click once to start a line, and again to end it">
        <input type="checkbox" checked={clicks} onChange={(e) => setClicks(e.target.checked)} />
        Click on, click off
      </label>
      {full && <p role="status">The page is full. Undo or clear to draw more.</p>}
    </div>
  );
}
