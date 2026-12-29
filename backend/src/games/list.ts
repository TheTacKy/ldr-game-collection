import type { Game, Table } from './game.js';
import { QuestionCards } from './cards/cards.js';
import { Charades } from './charades/charades.js';
import { DrawAndGuess } from './drawing/drawing.js';
import { FourInARow } from './four/four.js';
import { MemoryMatch } from './memory/memory.js';
import { Photobooth } from './photobooth/photobooth.js';
import { Quiz } from './quiz/quiz.js';

export type Section = 'Warm-up' | 'Competitive' | 'Bonding';
export interface GameEntry {
  id: string;
  name: string;
  section: Section;
  needsCameras: boolean;
  open: (table: Table) => Game;
}

export const GAMES: readonly GameEntry[] = [
  {
    id: 'cards',
    name: 'Question cards',
    section: 'Warm-up',
    needsCameras: false,
    open: (table) => new QuestionCards(table),
  },
  {
    id: 'four',
    name: 'Four in a row',
    section: 'Warm-up',
    needsCameras: false,
    open: (table) => new FourInARow(table),
  },
  {
    id: 'memory',
    name: 'Memory match',
    section: 'Competitive',
    needsCameras: false,
    open: (table) => new MemoryMatch(table),
  },
  {
    id: 'quiz',
    name: 'How well do you know me',
    section: 'Competitive',
    needsCameras: false,
    open: (table) => new Quiz(table),
  },
  { id: 'charades', name: 'Charades', section: 'Bonding', needsCameras: true, open: (table) => new Charades(table) },
  {
    id: 'drawing',
    name: 'Draw and guess',
    section: 'Bonding',
    needsCameras: false,
    open: (table) => new DrawAndGuess(table),
  },
  {
    id: 'photobooth',
    name: 'Photobooth',
    section: 'Bonding',
    needsCameras: true,
    open: (table) => new Photobooth(table),
  },
];
