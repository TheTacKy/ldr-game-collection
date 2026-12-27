import type { CSSProperties } from 'react';
import { LAYOUTS, type Layout } from '../lib/layouts';
import { FRAMES, stripCaption } from '../lib/strip';
import { EXAMPLE_SLOTS } from './Friends';
import { LayoutPicker } from './LayoutPicker';
import { Strip, stripRatio } from './Strip';

export function ChooseLayout({ title, layout, onLayout, onNext }: { title: string; layout: Layout; onLayout: (layout: Layout) => void; onNext: () => void }) {
  return (
    <main className="layout-main">
      <div className="layout-choose">
        <h1>Choose a layout</h1>
        <LayoutPicker layouts={LAYOUTS} value={layout} onChange={onLayout} />
        <button type="button" className="button primary big" onClick={onNext}>Continue</button>
      </div>
      <div className="layout-preview">
        <p className="room-title">{title}</p>
        <div className="stage" style={{ '--ratio': stripRatio(layout) } as CSSProperties} role="img" aria-label={`Example strip, ${layout.spoken}`}>
          <Strip className="pick-strip" layout={layout} frame={FRAMES[0]!} caption={stripCaption(title)} slots={Array.from({ length: layout.slots }, (_, i) => EXAMPLE_SLOTS[i % EXAMPLE_SLOTS.length])} />
        </div>
      </div>
    </main>
  );
}
