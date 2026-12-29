import { useRef, type KeyboardEvent, type PointerEvent, type TouchEvent } from 'react';
import { keepInside, type Layer, type Place } from './scene';

const NUDGE = 0.02;
/** A person fills roughly this much of their square picture. */
const BODY = { width: 0.6, height: 0.9 };
const KEYS: Record<string, Partial<Record<keyof Place, number>>> = {
  ArrowLeft: { x: -NUDGE },
  ArrowRight: { x: NUDGE },
  ArrowUp: { y: -NUDGE },
  ArrowDown: { y: NUDGE },
  '+': { size: NUDGE },
  '=': { size: NUDGE },
  '-': { size: -NUDGE },
};
interface Drag {
  id: string;
  pointer: number;
  resize: boolean;
  x: number;
  y: number;
  place: Place;
}
interface Props {
  layers: Layer[];
  nameOf: (id: string) => string;
  onMove: (place: Place & { id: string }) => void;
}

const percent = (share: number) => `${Math.min(1, Math.max(0, share)) * 100}%`;
/** The part of a person's box that is inside the picture. */
function boxOf({ x, y, size }: Place) {
  const half = (size * BODY.width) / 2;
  return {
    left: percent(x - half),
    right: percent(1 - x - half),
    top: percent(y - size * BODY.height),
    bottom: percent(1 - y),
  };
}
// Dragging a person must not also scroll to the next page.
const keepTouch = (e: TouchEvent) => e.stopPropagation();

/** Invisible handles over the cut-out people: drag to move, or pull the corner to resize. */
export function Movers({ layers, nameOf, onMove }: Props) {
  const areaRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  function begin(e: PointerEvent, { id, place }: Layer) {
    // A second finger must not take over from the first, or the person jumps between them.
    if (e.button || !e.isPrimary) return;
    const resize = !!(e.target as Element).closest('.mover-corner');
    drag.current = { id, pointer: e.pointerId, resize, x: e.clientX, y: e.clientY, place };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (drag.current?.pointer !== e.pointerId) return;
    const { id, resize, x, y, place } = drag.current,
      width = areaRef.current!.clientWidth;
    const dx = (e.clientX - x) / width,
      dy = (e.clientY - y) / width;
    // The feet stay put while resizing, so the width grows on both sides.
    onMove({
      id,
      ...keepInside(
        resize ? { ...place, size: place.size + (dx * 2 - dy) / 2 } : { ...place, x: place.x + dx, y: place.y + dy },
      ),
    });
  }
  function press(e: KeyboardEvent, { id, place }: Layer) {
    const change = KEYS[e.key];
    if (!change) return;
    e.preventDefault();
    const { x = 0, y = 0, size = 0 } = change;
    onMove({ id, ...keepInside({ x: place.x + x, y: place.y + y, size: place.size + size }) });
  }
  const end = (e: PointerEvent) => {
    if (drag.current?.pointer === e.pointerId) drag.current = null;
  };

  return (
    <div ref={areaRef} className="movers" onTouchStart={keepTouch} onTouchMove={keepTouch}>
      {layers.map((layer) => (
        <button
          type="button"
          key={layer.id}
          className="mover"
          style={boxOf(layer.place)}
          aria-label={`Move or resize: ${nameOf(layer.id)}`}
          onPointerDown={(e) => begin(e, layer)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onKeyDown={(e) => press(e, layer)}
        >
          <span className="mover-corner" />
        </button>
      ))}
    </div>
  );
}
