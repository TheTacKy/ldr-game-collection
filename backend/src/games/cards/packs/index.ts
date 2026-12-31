import { keyOf, type Pack } from '../../packs/pack.js';
import { acrossTheMiles } from './acrossTheMiles.js';
import { anime } from './anime.js';
import { deeper } from './deeper.js';
import { dreamingAhead } from './dreamingAhead.js';
import { everyday } from './everyday.js';
import { festivals } from './festivals.js';
import { films } from './films.js';
import { flirty } from './flirty.js';
import { food } from './food.js';
import { gamesMusic } from './gamesMusic.js';
import { lookingBack } from './lookingBack.js';
import { showAndTell } from './showAndTell.js';
import { thisOrThat, type Either } from './thisOrThat.js';
import { usTwo } from './usTwo.js';

/** A question to answer out loud, or two sides to choose from. */
export type Card = string | Either;
/** What it says on the card. */
export const textOf = (card: Card) => (typeof card === 'string' ? card : `${keyOf(card)}?`);

export const PACKS: readonly Pack<Card>[] = [
  everyday,
  food,
  lookingBack,
  dreamingAhead,
  thisOrThat,
  showAndTell,
  acrossTheMiles,
  anime,
  films,
  gamesMusic,
  festivals,
  usTwo,
  deeper,
  flirty,
];
export { CLOSING } from './closing.js';
export { wildcards } from './wildcards.js';
