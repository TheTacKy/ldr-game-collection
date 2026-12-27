import type { Layout } from '../lib/layouts';

export function LayoutPicker({
  layouts,
  value,
  onChange,
}: {
  layouts: readonly Layout[];
  value: Layout;
  onChange: (layout: Layout) => void;
}) {
  return (
    <fieldset className="options layouts">
      <legend>
        Layout <span className="legend-value">{value.name}</span>
      </legend>
      {layouts.map((l) => (
        <label className="choice" key={l.id} title={l.name}>
          <input
            type="radio"
            name="layout"
            checked={l.id === value.id}
            onChange={() => onChange(l)}
            aria-label={l.spoken}
          />
          <span>
            <span
              className="glyph"
              style={{ gridTemplateColumns: `repeat(${l.across}, 1fr)` }}
              data-size={Math.max(l.across, l.down)}
            >
              {Array.from({ length: l.slots }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
