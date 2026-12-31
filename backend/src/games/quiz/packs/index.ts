import type { QuizPack } from '../question.js';
import { anime } from './anime.js';
import { daydreams } from './daydreams.js';
import { everyday } from './everyday.js';
import { festivals } from './festivals.js';
import { flirty } from './flirty.js';
import { food } from './food.js';
import { growing } from './growing.js';
import { screen } from './screen.js';
import { surface } from './surface.js';
import { timeOff } from './timeOff.js';
import { usTwo } from './usTwo.js';

/** In the order they are shown. */
export const PACKS: readonly QuizPack[] = [
  everyday,
  food,
  growing,
  daydreams,
  timeOff,
  anime,
  screen,
  festivals,
  usTwo,
  surface,
  flirty,
];
