import { GAMES, type Section } from '../games/list.js';

/** The floor is 1200 by 440 units, and the website scales it to fit the screen. */
export interface Point {
  x: number;
  y: number;
}
/** Where a game is played from. `x` and `y` are its top left corner. */
export interface Spot extends Point {
  id: string;
  name: string;
  section: Section;
  w: number;
  h: number;
  needsCameras: boolean;
}
export interface Floor {
  width: number;
  height: number;
  /** How far around the floor people may walk. Each screen stretches it to the room it has. */
  border: number;
  spots: Spot[];
}

const PLACES: Record<string, Pick<Spot, 'x' | 'y' | 'w' | 'h'>> = {
  cards: { x: 10, y: 34, w: 230, h: 160 },
  four: { x: 10, y: 226, w: 230, h: 160 },
  memory: { x: 360, y: 34, w: 230, h: 160 },
  quiz: { x: 360, y: 226, w: 230, h: 160 },
  charades: { x: 710, y: 34, w: 230, h: 160 },
  drawing: { x: 960, y: 34, w: 230, h: 160 },
  photobooth: { x: 710, y: 226, w: 480, h: 160 },
};

export const FLOOR: Floor = {
  width: 1200,
  height: 440,
  border: 100,
  spots: GAMES.map(({ id, name, section, needsCameras }) => ({
    id,
    name,
    section,
    ...PLACES[id]!,
    needsCameras,
  })),
};

export function spotAt({ x, y }: Point): Spot | null {
  return FLOOR.spots.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) ?? null;
}
/** Where somebody stands when they arrive. `index` is their place in order of arrival. */
export const entrance = (index: number): Point => ({ x: 560 + index * 80, y: 410 });
/** Where somebody stands after a game: just off its spot, so it doesn't start again. */
export const beside = ({ x, y, w, h }: Spot, index: number): Point => ({
  x: x + w / 2 - 40 + index * 80,
  y: y + h + 30,
});
