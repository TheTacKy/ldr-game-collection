import type { Game, Table } from './game.js';
import { Photobooth } from './photobooth/photobooth.js';

export type Section = 'Warm-up' | 'Competitive' | 'Bonding';
export interface GameEntry {
  id: string;
  name: string;
  section: Section;
  needsCameras: boolean;
  /** Null until the game is built. */
  open: ((table: Table) => Game) | null;
}

export const GAMES: readonly GameEntry[] = [
  { id: 'cards', name: 'Question cards', section: 'Warm-up', needsCameras: false, open: null },
  { id: 'four', name: 'Four in a row', section: 'Warm-up', needsCameras: false, open: null },
  { id: 'memory', name: 'Memory match', section: 'Competitive', needsCameras: false, open: null },
  { id: 'quiz', name: 'How well do you know me', section: 'Competitive', needsCameras: false, open: null },
  { id: 'charades', name: 'Charades', section: 'Bonding', needsCameras: true, open: null },
  { id: 'drawing', name: 'Draw and guess', section: 'Bonding', needsCameras: false, open: null },
  {
    id: 'photobooth',
    name: 'Photobooth',
    section: 'Bonding',
    needsCameras: true,
    open: (table) => new Photobooth(table),
  },
];
