import type { Pack } from '../../packs/pack.js';
import type { Pair } from '../pairs.js';
import { food } from './food.js';
import { animals } from './animals.js';
import { places } from './places.js';
import { nightIn } from './night-in.js';
import { shapes } from './shapes.js';
import { together } from './together.js';
import { anime } from './anime.js';
import { korea } from './korea.js';
import { videoGames } from './video-games.js';
import { festivals } from './festivals.js';
import { opposites } from './opposites.js';

/** In the order they are shown. */
export const PACKS: readonly Pack<Pair>[] = [
  food,
  animals,
  places,
  nightIn,
  shapes,
  together,
  anime,
  korea,
  videoGames,
  festivals,
  opposites,
];
