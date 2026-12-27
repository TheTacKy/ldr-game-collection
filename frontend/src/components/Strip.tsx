import type { CSSProperties, ReactNode } from 'react';
import type { Layout } from '../lib/layouts';
import { STRIP, stripLayout, type Frame } from '../lib/strip';

/** A strip drawn in the page, with the same proportions as the saved picture. */
export function Strip({
  layout,
  slots,
  frame,
  caption,
  className = '',
}: {
  layout: Layout;
  slots: ReactNode[];
  frame: Frame;
  caption: string[];
  className?: string;
}) {
  const { width, footer } = stripLayout(layout, caption.length);
  const share = (px: number) => `${(px / width) * 100}cqw`;
  const style = {
    '--frame': frame.colour,
    '--frame-ink': frame.ink,
    '--across': layout.across,
    '--margin': share(STRIP.margin),
    '--gap': share(STRIP.gap),
    '--footer': share(footer),
    '--caption': share(STRIP.caption),
  } as CSSProperties;
  return (
    <div className={`strip ${className}`} style={style}>
      <div className="strip-paper">
        {Array.from({ length: layout.slots }, (_, i) => (
          <div className="strip-slot" key={i}>
            {slots[i]}
          </div>
        ))}
        <p className="strip-caption">
          {caption.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </p>
      </div>
    </div>
  );
}

/** Width divided by height, for sizing a strip to the space it has. */
export function stripRatio(layout: Layout, caption: string[]) {
  const { width, height } = stripLayout(layout, caption.length);
  return width / height;
}
