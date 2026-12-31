import type { Pack } from '../../packs/pack.js';
import { everyday } from './everyday.js';
import { animals } from './animals.js';
import { food } from './food.js';
import { characters } from './characters.js';
import { smallDisasters } from './small-disasters.js';
import { onlyYourFace } from './only-your-face.js';
import { onlyYourHands } from './only-your-hands.js';
import { sportAndDance } from './sport-and-dance.js';
import { anime } from './anime.js';
import { filmsAndTv } from './films-and-tv.js';
import { videoGames } from './video-games.js';
import { kPopAndMusic } from './k-pop-and-music.js';
import { festivals } from './festivals.js';
import { usTwo } from './us-two.js';
import { aLittleFlirty } from './a-little-flirty.js';

/** In the order they are shown. */
export const PACKS: readonly Pack[] = [
  everyday,
  animals,
  food,
  characters,
  smallDisasters,
  onlyYourFace,
  onlyYourHands,
  sportAndDance,
  anime,
  filmsAndTv,
  videoGames,
  kPopAndMusic,
  festivals,
  usTwo,
  aLittleFlirty,
];
