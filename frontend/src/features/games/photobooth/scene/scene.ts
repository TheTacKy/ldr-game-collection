/** Where a cut-out person stands: the middle of their feet, and their width. All are shares of the scene's width. */
export interface Place {
  x: number;
  y: number;
  size: number;
}
export interface Scene {
  /** A colour, `original` for somebody's real room, or `apart` for a picture each, side by side. */
  background: string;
  /** Whose room it is, or TURNS. Nobody chosen means the host's. */
  room: string | null;
  places: Record<string, Place>;
}
export interface SceneChange {
  background?: string;
  room?: string;
  place?: Place & { id: string };
}
export interface Layer {
  id: string;
  cut: boolean;
  place: Place;
}

export const ORIGINAL = 'original';
/** Instead of whose room it is: one photo in each, by turns. */
export const TURNS = 'turns';
/** For when a cut-out looks bad, or can't be made at all. */
export const APART = 'apart';
export const EMPTY_SCENE: Scene = { background: ORIGINAL, room: null, places: {} };
export const FULL: Place = { x: 0.5, y: 1, size: 1 };
const SIZES = [1, 0.85, 0.7, 0.6, 0.55, 0.5, 0.45, 0.45];
const MIN_SIZE = 0.25,
  MAX_SIZE = 1.6;

const sizeFor = (count: number) => SIZES[Math.min(count, SIZES.length) - 1]!;

/** Side by side along the bottom edge, so nobody seems to float. */
function inLine(index: number, count: number): Place {
  if (count === 1) return FULL;
  const step = count === 2 ? 0.4 : 0.66 / (count - 1);
  return { x: 0.5 + (index - (count - 1) / 2) * step, y: 1, size: sizeFor(count) };
}
/** Around the person whose room it is, who is in the middle: right, left, right… */
function around(index: number, count: number): Place {
  const side = index % 2 ? -1 : 1;
  return { x: 0.5 + side * (0.28 + 0.07 * Math.floor(index / 2)), y: 1, size: sizeFor(count) };
}

export function roomOwner(scene: Scene, people: readonly string[]) {
  return scene.room && people.includes(scene.room) ? scene.room : people[0];
}

/** The scene for one photo, which only differs between photos when they take turns. */
export const sceneFor = (scene: Scene, photo: number, people: readonly string[]): Scene =>
  scene.background === ORIGINAL && scene.room === TURNS ? { ...scene, room: people[photo % people.length]! } : scene;

/** Everybody in the picture from back to front. `people` is in order of arrival, host first. */
export function arrange(scene: Scene, people: readonly string[]): Layer[] {
  const placed = (id: string, start: Place): Layer => ({ id, cut: true, place: scene.places[id] ?? start });
  if (scene.background === APART) return people.map((id) => ({ id, cut: false, place: FULL }));
  if (scene.background !== ORIGINAL) {
    if (people.length === 1) return [{ id: people[0]!, cut: true, place: FULL }];
    return people.map((id, i) => placed(id, inLine(i, people.length)));
  }
  const owner = roomOwner(scene, people);
  if (!owner) return [];
  const guests = people.filter((id) => id !== owner);
  return [{ id: owner, cut: false, place: FULL }, ...guests.map((id, i) => placed(id, around(i, people.length)))];
}

export function changeScene(scene: Scene, { place, ...rest }: SceneChange): Scene {
  if (!place) return { ...scene, ...rest };
  const { id, ...spot } = place;
  return { ...scene, ...rest, places: { ...scene.places, [id]: spot } };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Keeps a person big enough to see, and always partly in the picture. */
export const keepInside = ({ x, y, size }: Place): Place => ({
  x: clamp(x, 0, 1),
  y: clamp(y, 0.3, 1 + clamp(size, MIN_SIZE, MAX_SIZE) * 0.5),
  size: clamp(size, MIN_SIZE, MAX_SIZE),
});
