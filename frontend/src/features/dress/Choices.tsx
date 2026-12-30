import type { ReactNode } from 'react';
import type { Option } from '../avatar/look';

interface Props {
  legend: string;
  options: readonly Option[];
  value: string;
  onPick: (id: string) => void;
  /** Draws an option that isn't a colour. */
  draw?: (id: string) => ReactNode;
}

/** One thing to pick: colours as swatches, anything else as small drawings. Each has its name under it. */
export function Choices({ legend, options, value, onPick, draw }: Props) {
  return (
    <fieldset className="options parts">
      <legend>{legend}</legend>
      {options.map(({ id, name, colour }) => (
        <label className="choice" key={id}>
          <input type="radio" name={legend} checked={value === id} onChange={() => onPick(id)} />
          {colour ? (
            <span className="swatch" style={{ background: colour }} />
          ) : (
            <span className="part">{draw?.(id)}</span>
          )}
          <small>{name}</small>
        </label>
      ))}
    </fieldset>
  );
}
