import type { Pack } from '../../packs/pack.js';
import { animals } from './animals.js';
import { anime } from './anime.js';
import { everyday } from './everyday.js';
import { festivals } from './festivals.js';
import { food } from './food.js';
import { hard } from './hard.js';
import { makeBelieve } from './make-believe.js';
import { out } from './out.js';
import { screen } from './screen.js';
import { silly } from './silly.js';
import { us } from './us.js';

/** In the order they are shown. */
export const PACKS: readonly Pack[] = [
  everyday,
  animals,
  food,
  out,
  makeBelieve,
  silly,
  hard,
  anime,
  screen,
  festivals,
  us,
];
