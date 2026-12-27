import type { CSSProperties, ReactNode } from 'react';
import { SLOT_COUNT } from '../lib/picks';
import { STRIP, stripLayout, type Frame } from '../lib/strip';

const { width } = stripLayout();
const share = (px: number) => `${(px / width) * 100}cqw`;

/** A strip drawn in the page, with the same proportions as the saved picture. */
export function Strip({ slots, frame, caption, className = '' }: { slots: ReactNode[]; frame: Frame; caption: string; className?: string }) {
  const style = {
    '--frame': frame.colour, '--frame-ink': frame.ink,
    '--margin': share(STRIP.margin), '--gap': share(STRIP.gap), '--footer': share(STRIP.footer), '--caption': share(44),
  } as CSSProperties;
  return (
    <div className={`strip ${className}`} style={style}>
      <div className="strip-paper">
        {Array.from({ length: SLOT_COUNT }, (_, i) => <div className="strip-slot" key={i}>{slots[i]}</div>)}
        <p className="strip-caption">{caption}</p>
      </div>
    </div>
  );
}
