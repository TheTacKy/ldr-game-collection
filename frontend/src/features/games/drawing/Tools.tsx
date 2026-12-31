import { useState } from 'react';
import { COLORS, ERASER, WIDTHS } from './strokes';

/** What somebody draws with. Kept for the whole game, so that the next page starts with the same. */
export function useTools() {
  const [color, setColor] = useState(0);
  const [width, setWidth] = useState(0);
  /** A click starts a line and another one ends it, instead of holding the button down. */
  const [clicks, setClicks] = useState(false);
  return {
    color,
    width,
    clicks,
    setWidth,
    setClicks,
    setColor(next: number) {
      setColor(next);
      if (width === ERASER.width) setWidth(0);
    },
    /** The colour and width for the next line. */
    pen: width === ERASER.width ? ERASER : { color, width },
  };
}
export type Drawer = ReturnType<typeof useTools>;

interface Props {
  tools: Drawer;
  /** For a squiggle, which is always one black line. */
  plain?: boolean;
  empty: boolean;
  full: boolean;
  onTakeBack: (type: 'undo' | 'clear') => void;
}

export function Tools({ tools, plain, empty, full, onTakeBack }: Props) {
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
                  checked={color === i && width !== ERASER.width}
                  onChange={() => setColor(i)}
                />
                <span className="swatch" style={{ background: value }} />
              </label>
            ))}
          </fieldset>
          <fieldset className="options">
            <legend className="sr-only">Line</legend>
            {WIDTHS.map(({ name, value }, i) => (
              <label key={name} className={i === ERASER.width ? 'choice easel-eraser' : 'choice'} title={name}>
                <input type="radio" name="width" aria-label={name} checked={width === i} onChange={() => setWidth(i)} />
                <span>{i === ERASER.width ? name : <i className="easel-dot" style={{ width: value * 0.7 }} />}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      <button
        type="button"
        className="button small"
        title="Undo (Ctrl+Z)"
        disabled={empty}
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
