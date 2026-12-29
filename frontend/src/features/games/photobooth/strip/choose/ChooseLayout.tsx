import type { CSSProperties } from 'react';
import { Check } from '../../../../../shared/ui/Check';
import { EXAMPLE_SLOTS } from '../Friends';
import { LayoutPicker } from '../LayoutPicker';
import { StepButton } from '../../../../../shared/ui/StepButton';
import { Strip, stripRatio } from '../Strip';
import { TopBar } from '../../../../../shared/ui/TopBar';
import { layoutOf, LAYOUTS } from '../layouts';
import type { StripChoice } from '../../messages';
import { FRAMES, stripCaption } from '../stripPicture';

interface Props {
  title: string;
  strip: StripChoice;
  onStrip: (strip: StripChoice) => void;
  onUp?: () => void;
  onDown: () => void;
  onLeave: () => void;
}

export function ChooseLayout({ title, strip, onStrip, onUp, onDown, onLeave }: Props) {
  const layout = layoutOf(strip.layout),
    caption = stripCaption(title, strip);
  return (
    <div className="page">
      <TopBar title="Photobooth" onBack={onLeave} onUp={onUp} />
      <main className="layout-main">
        <div className="layout-choose">
          <h1>Choose a layout</h1>
          <LayoutPicker layouts={LAYOUTS} value={layout} onChange={({ id }) => onStrip({ ...strip, layout: id })} />
          <div className="checks">
            <Check label="Include title" checked={strip.title} onChange={(on) => onStrip({ ...strip, title: on })} />
            <Check label="Include date" checked={strip.date} onChange={(on) => onStrip({ ...strip, date: on })} />
          </div>
          <button type="button" className="button primary big" onClick={onDown}>
            Continue
          </button>
        </div>
        <div className="layout-preview">
          <p className="room-title">{title}</p>
          <div
            className="stage"
            style={{ '--ratio': stripRatio(layout, caption) } as CSSProperties}
            role="img"
            aria-label={`Example strip, ${layout.spoken}`}
          >
            <Strip
              className="pick-strip"
              layout={layout}
              frame={FRAMES[0]!}
              caption={caption}
              slots={Array.from({ length: layout.slots }, (_, i) => EXAMPLE_SLOTS[i % EXAMPLE_SLOTS.length])}
            />
          </div>
        </div>
      </main>
      <StepButton direction="down" onStep={onDown} />
    </div>
  );
}
