/** One side of a pair. Everything about it is text, and the pictures are emoji, drawn by each person's own device. */
export interface Face {
  show: string;
  /** What a picture is called, for people who can't see it. */
  name: string;
}
const picture = (show: string, name: string): Face => ({ show, name });
const word = (show: string): Face => ({ show, name: show });

export const PICTURES: readonly Face[] = [
  picture('🐙', 'Octopus'),
  picture('🌵', 'Cactus'),
  picture('🍕', 'Pizza'),
  picture('🚲', 'Bicycle'),
  picture('🎈', 'Balloon'),
  picture('🦊', 'Fox'),
  picture('🌙', 'Moon'),
  picture('⛵', 'Sailboat'),
  picture('🍓', 'Strawberry'),
  picture('🎸', 'Guitar'),
  picture('🐢', 'Turtle'),
  picture('☂️', 'Umbrella'),
  picture('🍩', 'Doughnut'),
  picture('🚀', 'Rocket'),
  picture('🦋', 'Butterfly'),
  picture('🏔️', 'Mountain'),
  picture('🐧', 'Penguin'),
  picture('🌻', 'Sunflower'),
  picture('🔑', 'Key'),
  picture('🍉', 'Watermelon'),
  picture('🐝', 'Bee'),
  picture('⏰', 'Alarm clock'),
  picture('🎩', 'Top hat'),
  picture('🐳', 'Whale'),
];
export const WORDS: readonly Face[] = [
  'Picnic',
  'Thunder',
  'Pillow',
  'Harbour',
  'Whisper',
  'Lantern',
  'Cinnamon',
  'Postcard',
  'Blanket',
  'Garden',
  'Midnight',
  'Bakery',
  'Feather',
  'Compass',
  'Pancake',
  'Bridge',
  'Candle',
  'Jigsaw',
  'Island',
  'Teapot',
  'Meadow',
  'Suitcase',
  'Snowball',
  'Library',
].map(word);
