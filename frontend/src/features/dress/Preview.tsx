import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Extra, Look } from '../avatar/look';
import { Dressed } from './Dressed';
import { EXTRA_BOXES } from './extraBoxes';
import { adjust, nameOfExtra, nudge } from './extras';

/** The size of the drawing that every place is measured in. */
const WIDTH = 64;
const HEIGHT = 100;

interface Props {
  look: Look;
  picture: Blob | null;
  /** The accessory being placed. */
  active: string | null;
  onActive: (id: string) => void;
  onExtras: (extras: readonly Extra[]) => void;
}

/** How the avatar looks so far. Accessories are moved right here, with the mouse, a finger or the arrow keys. */
export function Preview({ look, picture, active, onActive, onExtras }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const held = useRef<{ id: string; fromX: number; fromY: number; x: number; y: number } | null>(null);

  function grab(event: PointerEvent<HTMLButtonElement>, { id, x, y }: Extra) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = { id, fromX: event.clientX, fromY: event.clientY, x, y };
    onActive(id);
  }
  function drag(event: PointerEvent) {
    const start = held.current;
    if (!start || !layer.current) return;
    const unit = layer.current.clientWidth / WIDTH;
    const x = start.x + (event.clientX - start.fromX) / unit,
      y = start.y + (event.clientY - start.fromY) / unit;
    onExtras(adjust(look.extras, start.id, { x, y }));
  }
  function onKey(event: KeyboardEvent, extra: Extra) {
    const to = nudge(extra, event.key, event.shiftKey);
    if (!to) return;
    event.preventDefault();
    onActive(extra.id);
    onExtras(adjust(look.extras, extra.id, to));
  }
  const drop = () => {
    held.current = null;
  };

  return (
    <div className="preview">
      <div className="preview-person" ref={layer}>
        <Dressed look={look} picture={picture} />
        {look.extras.map((extra) => {
          const box = EXTRA_BOXES[extra.id];
          if (!box) return null;
          return (
            <button
              type="button"
              key={extra.id}
              className="extra-handle"
              data-active={extra.id === active || undefined}
              aria-label={`Move ${nameOfExtra(extra.id).toLowerCase()}`}
              aria-describedby="handle-help"
              style={{
                left: `${((box.x + extra.x) / WIDTH) * 100}%`,
                top: `${((box.y + extra.y) / HEIGHT) * 100}%`,
                width: `${((box.w * extra.size) / WIDTH) * 100}%`,
                height: `${((box.h * extra.size) / HEIGHT) * 100}%`,
                rotate: `${extra.tilt}deg`,
              }}
              onPointerDown={(e) => grab(e, extra)}
              onPointerMove={drag}
              onPointerUp={drop}
              onPointerCancel={drop}
              onFocus={() => onActive(extra.id)}
              onKeyDown={(e) => onKey(e, extra)}
            />
          );
        })}
      </div>
      <p className="hint" id="handle-help">
        {look.extras.length ? 'Drag an accessory, or move it with the arrow keys.' : ''}
      </p>
    </div>
  );
}
