import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fromHsv, toHsv, type Hsv } from './palette';
import { Slider } from './Slider';

/** Darker than this, every colour on the square would look black. */
const DARK = 0.25;
/** How far an arrow key goes, as a share of the square. */
const STEP = 0.03;
const within = (n: number) => Math.min(1, Math.max(0, n));

interface Props {
  color: string;
  /** The last colours used that aren't swatches. */
  recent: readonly string[];
  onPick: (color: string) => void;
}

/** Any colour at all: a square for its hue and strength, and how dark or light it is. */
export function ColorPanel({ color, recent, onPick }: Props) {
  const [mixed, setMixed] = useState(() => toHsv(color));
  /** Whether the slider was used, so that a dark colour is meant to be dark. */
  const [shaded, setShaded] = useState(false);
  const square = useRef<HTMLDivElement>(null);
  useEffect(() => square.current?.focus(), []);
  // Black and white have no hue, so what was mixed counts for as long as it's the same colour.
  const hsv = fromHsv(mixed) === color ? mixed : toHsv(color);
  const { h, s, v } = hsv;
  const mix = (next: Partial<Hsv>) => {
    const all = { ...hsv, ...next };
    setMixed(all);
    onPick(fromHsv(all));
  };
  const place = (across: number, up: number) =>
    mix({ h: within(across) * 360, s: within(up), v: shaded || v >= DARK ? v : 1 });

  const point = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.buttons & 1)) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    place((e.clientX - box.left) / box.width, 1 - (e.clientY - box.top) / box.height);
  };
  const press = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] }[e.key];
    if (!by) return;
    e.preventDefault();
    place(h / 360 + by[0]!, s + by[1]!);
  };
  return (
    <div className="color-panel" role="group" aria-label="More colours">
      <div
        ref={square}
        className="color-square"
        role="slider"
        tabIndex={0}
        aria-label="Colour and strength, with the arrow keys"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(h)}
        aria-valuetext={`Hue ${Math.round(h)}, strength ${Math.round(s * 100)}%`}
        onPointerDown={point}
        onPointerMove={point}
        onKeyDown={press}
      >
        <i style={{ left: `${h / 3.6}%`, top: `${100 - s * 100}%`, background: color }} />
      </div>
      <Slider
        name="Dark"
        value="Light"
        label="Dark to light"
        says={`${Math.round(v * 100)}% light`}
        min={0}
        max={100}
        at={Math.round(v * 100)}
        track={`linear-gradient(to right, #000, ${fromHsv({ h, s, v: 1 })})`}
        onMove={(light) => {
          setShaded(true);
          mix({ v: light / 100 });
        }}
      />
      {recent.length > 0 && (
        <div className="color-recent">
          <h3>Used before</h3>
          {recent.map((c, i) => (
            <button
              key={c}
              type="button"
              style={{ background: c }}
              title={c}
              aria-label={`Colour ${i + 1} used before`}
              onClick={() => onPick(c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
