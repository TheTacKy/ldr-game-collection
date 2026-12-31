import type { Pack } from '../../packs/pack.js';
import { ANIME } from './anime.js';
import { CLOSER } from './closer.js';
import { DRAMA } from './drama.js';
import { EASY } from './easy.js';
import { HALVES } from './halves.js';
import type { Idea } from './idea.js';
import { SCENES } from './scenes.js';
import { SHOW } from './show.js';

/** In the order people see them. Each has at least as many ideas as the longest strip has photos. */
export const PACKS: readonly Pack<Idea>[] = [EASY, SCENES, SHOW, HALVES, ANIME, DRAMA, CLOSER];
