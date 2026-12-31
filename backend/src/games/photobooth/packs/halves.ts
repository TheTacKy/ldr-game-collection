import type { Pack } from '../../packs/pack.js';
import type { Halves } from './idea.js';

const pair = (id: string, one: string, other: string): Halves => ({ id, cues: [one, other] });

/** Each cue is fine alone, and funny once they see the other one next to it. */
export const HALVES: Pack<Halves> = {
  id: 'halves',
  name: 'Two halves',
  about: 'A different secret idea for each of you',
  kind: 'extra',
  items: [
    pair('news', 'You’ve just had wonderful news', 'It’s raining. Again'),
    pair('ring', 'You’re down on one knee with a ring', 'You’ve just seen a really good dog'),
    pair('ghost', 'You’re telling a scary ghost story', 'You’re a ghost, and they don’t know yet'),
    pair('statue', 'You’re a famous statue', 'You’re an art critic, and you hate it'),
    pair('singing', 'You’re singing your heart out', 'It’s 3 a.m. and the neighbour is singing'),
    pair('chef', 'You’re a chef serving your masterpiece', 'There’s a hair in your noodles'),
    pair('selfie', 'You’re taking a very glamorous selfie', 'You’re photobombing somebody'),
    pair('magic', 'You’re doing an amazing magic trick', 'You can see exactly how the trick works'),
    pair('tart', 'You’ve eaten the last egg tart. Look innocent', 'Somebody has eaten your egg tart'),
    pair('ladder', 'You’re at the top of a very tall ladder', 'Your one job was holding the ladder'),
    pair('cat', 'You’re a cat who has never once been fed', 'You’ve fed the cat. Twice'),
    pair('plane', 'You’re flying a plane for the first time', 'You’re a relaxed passenger with a tiny coffee'),
    pair('haircut', 'You love your new haircut. No mirror yet', 'You’re a hairdresser who has gone too far'),
    pair('staring', 'You’re in a staring contest. Don’t blink', 'A bee has just landed on your nose'),
  ],
};
