import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ColorPanel } from './ColorPanel';
import { PALETTE } from './palette';
import { Slider } from './Slider';
import { ALPHA, WIDTH, type Drawer, type ToolChoice } from './useTools';

export { useTools, type Drawer, type ToolChoice } from './useTools';
export type Revision = 'undo' | 'redo' | 'clear';

const KINDS: readonly { id: ToolChoice; name: string; key?: string; icon: ReactNode }[] = [
  {
    id: 'brush',
    name: 'Brush',
    key: 'B',
    icon: (
      <>
        <path d="M20.5 3.5c-3.5 1.6-7.4 5-10 9l2.5 2.5c4-2.6 6.4-6.5 7.5-11.5Z" />
        <path d="M9.5 13.5c-2.6 0-3.5 1.6-3.7 3.3-.1 1.4-.9 2.3-2.3 2.7 3.5 1.6 8 .8 8.5-3.5Z" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'fill',
    name: 'Fill',
    key: 'F',
    icon: (
      <>
        <path d="M10 4.5 3 11.5l7 7 7.5-7.5L9 2.5" />
        <path d="M4 11.5h13l-7 7Z" fill="currentColor" />
        <path d="M20 14.5c1.2 1.9 1.7 2.9 1.7 3.8a1.7 1.7 0 0 1-3.4 0c0-.9.5-1.9 1.7-3.8Z" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'eraser',
    name: 'Eraser',
    key: 'E',
    icon: (
      <>
        <path d="m13.5 4.5 6 6-8.5 8.5H7.5l-4-4Z" />
        <path d="m8.5 9.5 6 6M11 19h9.5" />
      </>
    ),
  },
  { id: 'line', name: 'Line', icon: <path d="M4 20 20 4" /> },
  { id: 'box', name: 'Rectangle', icon: <path d="M3.5 6h17v12h-17Z" /> },
  { id: 'oval', name: 'Oval', icon: <ellipse cx="12" cy="12" rx="9" ry="6.5" /> },
  {
    id: 'pick',
    name: 'Pick a colour from the page',
    icon: (
      <>
        <path d="M13 8 4.5 16.5V19.5h3L16 11" />
        <path d="m11.5 6.5 6 6 1.3-1.3-1.6-1.6 2.6-2.6a2 2 0 0 0-2.8-2.8l-2.6 2.6-1.6-1.6Z" fill="currentColor" />
      </>
    ),
  },
];

interface Props {
  tools: Drawer;
  /** Leaves out the other tools. */
  only?: readonly ToolChoice[];
  /** For a squiggle, which is always one black line. */
  plain?: boolean;
  /** Whether there's nothing to undo. */
  untouched: boolean;
  redoable: boolean;
  /** Whether there's nothing to see. */
  empty: boolean;
  /** What there's no room for any more. */
  full: 'all' | 'fills' | null;
  onRevise: (type: Revision) => void;
  /** The page may not change just now. */
  locked?: boolean;
}

/** Everything around the page. */
export function Tools({ tools, only, plain, untouched, redoable, empty, full, onRevise, locked }: Props) {
  const { tool, filled, color, width, alpha, clicks } = tools;
  return (
    <div className="easel-tools">
      {!plain && (
        <>
          <div className="easel-kinds">
            <fieldset className="options">
              <legend className="sr-only">Tool</legend>
              {KINDS.filter(({ id }) => !only || only.includes(id)).map(({ id, name, key, icon }) => (
                <label key={id} className="choice" title={key ? `${name} (${key})` : name}>
                  <input
                    type="radio"
                    name="tool"
                    aria-label={name}
                    checked={tool === id}
                    onChange={() => tools.setTool(id)}
                  />
                  <span>
                    <svg viewBox="0 0 24 24" aria-hidden>
                      {icon}
                    </svg>
                  </span>
                </label>
              ))}
            </fieldset>
          </div>
          <div className="easel-paint">
            <fieldset className="easel-swatches">
              <legend className="sr-only">Colour</legend>
              {PALETTE.map(({ name, value }) => (
                <label key={name} className="choice" title={name}>
                  <input
                    type="radio"
                    name="color"
                    aria-label={name}
                    checked={color === value && tool !== 'eraser'}
                    onChange={() => tools.setColor(value)}
                  />
                  <span className="swatch" style={{ background: value }} />
                </label>
              ))}
            </fieldset>
            <MoreColors tools={tools} />
            <Slider
              name="Size"
              value={`${width}`}
              {...WIDTH}
              at={width}
              track="linear-gradient(to top left, var(--soft-ink) 49%, transparent 51%)"
              onMove={tools.setWidth}
              letGo
            />
            <Slider
              name="Solid"
              value={`${alpha}%`}
              {...ALPHA}
              at={alpha}
              track={`linear-gradient(to right, transparent, ${color})`}
              onMove={tools.setAlpha}
              letGo
            />
          </div>
        </>
      )}
      <div className="easel-row">
        <button
          type="button"
          className="button small"
          title="Undo (U or Ctrl+Z)"
          disabled={locked || untouched}
          onClick={() => onRevise('undo')}
        >
          Undo
        </button>
        <button
          type="button"
          className="button small"
          title="Redo (Ctrl+Y)"
          disabled={locked || !redoable}
          onClick={() => onRevise('redo')}
        >
          Redo
        </button>
        <button type="button" className="button small" disabled={locked || empty} onClick={() => onRevise('clear')}>
          Clear
        </button>
        <label className="easel-tick" title="For trackpads: click once to start a line, and again to end it">
          <input type="checkbox" checked={clicks} onChange={(e) => tools.setClicks(e.target.checked)} />
          Click on, click off
        </label>
        {!plain && (tool === 'box' || tool === 'oval') && (
          <label className="easel-tick">
            <input type="checkbox" checked={filled} onChange={(e) => tools.setFilled(e.target.checked)} />
            Filled in
          </label>
        )}
        {full && (
          <p role="status">
            {full === 'all'
              ? 'The page is full. Undo or clear to draw more.'
              : 'No room for another fill, but you can still draw.'}
          </p>
        )}
      </div>
    </div>
  );
}

/** Shows the colour in use, and opens the panel to mix another one. */
function MoreColors({ tools: { color, recent, setColor } }: { tools: Drawer }) {
  const [open, setOpen] = useState(false);
  const all = useRef<HTMLDivElement>(null),
    button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const elsewhere = (e: PointerEvent) => {
      if (!all.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener('pointerdown', elsewhere, true);
    return () => removeEventListener('pointerdown', elsewhere, true);
  }, [open]);
  return (
    <div
      ref={all}
      className="easel-more"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button ref={button} type="button" className="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i className="easel-now" style={{ background: color }} />
        More colours
      </button>
      {open && <ColorPanel {...{ color, recent }} onPick={setColor} />}
    </div>
  );
}
