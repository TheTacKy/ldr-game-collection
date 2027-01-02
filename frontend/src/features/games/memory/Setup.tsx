import type { SharedRoom } from '../../room/useRoom';
import { PackPicker } from '../packs/PackPicker';
import { Options } from '../start/Options';
import { MemoryPicture } from '../start/pictures/MemoryPicture';
import type { Start } from '../start/StartScreen';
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
export const Setup = ({ state: { choice, size, way }, play }: { state: MemoryState; play: SharedRoom['play'] }) => (
  <PackPicker choice={choice} play={play}>
    <Options title="How many" items={SIZES} now={size} onPick={(size) => play({ type: 'set', size })} />
    <Options title="Which way" items={WAYS} now={way} onPick={(way) => play({ type: 'set', way })} />
  </PackPicker>
);

/** What's beside those options, and starts the game with them. */
export const setup = ({ choice, size, way, step, target }: MemoryState, play: SharedRoom['play']): Start => ({
  picture: <MemoryPicture />,
  how:
    way === 'turns'
      ? 'Turn over two cards. If they belong together, you keep them and go again.'
      : `One of you turns the first card, the other the second. Find every pair with fewer than ${target} misses.`,
  onStart: () => play({ type: 'begin', step, size, way, picked: choice.picked }),
});
