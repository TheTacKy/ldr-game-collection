import type { SharedRoom } from '../../room/useRoom';
import { PackPicker } from '../packs/PackPicker';
import type { MemoryState, Size, Way } from './state';

const SIZES: { id: Size; name: string; about: string }[] = [
  { id: 'quick', name: 'Quick', about: '8 pairs' },
  { id: 'evening', name: 'Evening', about: '12 pairs' },
  { id: 'long', name: 'Long', about: '20 pairs' },
];
const WAYS: { id: Way; name: string; about: string }[] = [
  { id: 'turns', name: 'Taking turns', about: 'Who finds most?' },
  { id: 'together', name: 'Together', about: 'As one team' },
];

/** How they want to play. Both see the same, and either can change it. */
export function Setup({ state, play }: { state: MemoryState; play: SharedRoom['play'] }) {
  const { choice, size, way, step, target } = state;
  const options = <Id extends string>(
    label: string,
    items: { id: Id; name: string; about: string }[],
    now: Id,
    set: (id: Id) => object,
  ) => (
    <div className="memory-options" role="group" aria-label={label}>
      {items.map(({ id, name, about }) => (
        <button
          key={id}
          type="button"
          className="pack"
          aria-pressed={now === id}
          onClick={() => play({ type: 'set', ...set(id) })}
        >
          <strong>{name}</strong>
          <span>{about}</span>
        </button>
      ))}
    </div>
  );
  return (
    <PackPicker choice={choice} play={play}>
      <div className="memory-setup">
        {options('How many', SIZES, size, (size) => ({ size }))}
        {options('Which way', WAYS, way, (way) => ({ way }))}
        <p>
          {way === 'turns'
            ? 'Turn over two cards. If they belong together, you keep them and go again.'
            : `One of you turns the first card, the other the second. Find every pair with fewer than ${target} misses.`}
        </p>
        <button
          type="button"
          className="button primary big"
          onClick={() => play({ type: 'begin', step, size, way, picked: choice.picked })}
        >
          Start
        </button>
      </div>
    </PackPicker>
  );
}
