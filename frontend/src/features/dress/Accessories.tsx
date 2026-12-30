import { EXTRA_LIMITS, OPTIONS, type Extra, type Look } from '../avatar/look';
import { adjust, isFull, nameOfExtra, normalPlace, reach, toggle } from './extras';
import { Part } from './Part';

interface Props {
  look: Look;
  active: string | null;
  onActive: (id: string | null) => void;
  onExtras: (extras: readonly Extra[]) => void;
}

const toPercent = (value: number) => `${Math.round(value * 100)}%`;
const toWhole = (value: number) => String(Math.round(value));
const SLIDERS = [
  { part: 'size', name: 'Size', step: 0.05, say: toPercent },
  { part: 'tilt', name: 'Tilt', step: 5, say: (value: number) => `${value}°` },
  { part: 'x', name: 'Left and right', step: 1, say: toWhole },
  { part: 'y', name: 'Up and down', step: 1, say: toWhole },
] as const;

/** What to wear, and where exactly each one sits. */
export function Accessories({ look, active, onActive, onExtras }: Props) {
  const { extras } = look,
    full = isFull(extras),
    chosen = extras.find((extra) => extra.id === active) ?? extras.at(-1);
  function change(id: string) {
    const next = toggle(extras, id, look.ownFace);
    onExtras(next);
    onActive(next.length > extras.length ? id : (next.at(-1)?.id ?? null));
  }
  return (
    <>
      <fieldset className="options parts" aria-describedby="extras-help">
        <legend>
          Accessories
          <span className="legend-value">
            {extras.length} of {EXTRA_LIMITS.count}
          </span>
        </legend>
        {OPTIONS.extra.map(({ id, name }) => {
          const on = extras.some((extra) => extra.id === id);
          return (
            <label className="choice" key={id}>
              <input type="checkbox" checked={on} disabled={full && !on} onChange={() => change(id)} />
              <span className="part">
                <Part look={{ ...look, ownFace: false, extras: [{ id, ...normalPlace(id, false) }] }} />
              </span>
              <small>{name}</small>
            </label>
          );
        })}
      </fieldset>
      <p className="hint" id="extras-help">
        {full ? 'That’s as many as fit. Take one off to try another.' : ''}
      </p>
      {chosen && (
        <div className="place">
          <fieldset className="options">
            <legend>Place</legend>
            {extras.map(({ id }) => (
              <label className="choice" key={id}>
                <input type="radio" name="place" checked={chosen.id === id} onChange={() => onActive(id)} />
                <span className="chip">{nameOfExtra(id)}</span>
              </label>
            ))}
            <button
              type="button"
              className="button small"
              onClick={() => onExtras(adjust(extras, chosen.id, normalPlace(chosen.id, look.ownFace)))}
              aria-label={`Reset ${nameOfExtra(chosen.id).toLowerCase()}`}
            >
              Reset
            </button>
          </fieldset>
          <div className="sliders">
            {SLIDERS.map(({ part, name, step, say }) => {
              const [min, max] = reach(chosen.id)[part],
                value = chosen[part];
              return (
                <label key={part}>
                  <span>
                    {name} <span className="legend-value">{say(value)}</span>
                  </span>
                  <input
                    type="range"
                    {...{ min, max, step, value }}
                    aria-label={`${name}, ${nameOfExtra(chosen.id).toLowerCase()}`}
                    aria-valuetext={say(value)}
                    onChange={(e) => onExtras(adjust(extras, chosen.id, { [part]: e.target.valueAsNumber }))}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
