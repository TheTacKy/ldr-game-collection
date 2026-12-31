import type { Pack } from '../../packs/pack.js';

/** Both tap a side in secret, and then they see each other's. */
export interface Either {
  id: string;
  sides: [string, string];
}
const either = (a: string, b: string): Either => ({ id: `${a} or ${b[0]!.toLowerCase()}${b.slice(1)}`, sides: [a, b] });

export const thisOrThat: Pack<Either> = {
  id: 'this-or-that',
  name: 'This or that',
  about: 'Tap a side in secret, then compare',
  kind: 'everyday',
  items: [
    either('Mountains', 'The sea'),
    either('Window seat', 'Aisle seat'),
    either('A bowl of ramen', 'A bowl of phở'),
    either('Arrive an hour early', 'Run for the last train'),
    either('Cook together', 'Order in and talk'),
    either('Know how it ends', 'Never know how it ends'),
    either('Karaoke all night', 'Board games all night'),
    either('Never be cold again', 'Never be tired again'),
    either('One long call', 'Messages all day'),
    either('Bubble tea', 'Coffee'),
    either('A cat that ignores you', 'A dog that needs you'),
    either('Get up for the sunrise', 'Stay up for the sunrise'),
    either('Read minds', 'Be invisible'),
    either('Old streets full of stories', 'Neon lights and noise'),
    either('Sort it out now', 'Sleep on it'),
    either('A plan for every hour', 'No plan at all'),
    either('Dance badly in public', 'Sing badly in public'),
    either('A pause button', 'A rewind button'),
    either('A tiny flat in a huge city', 'A huge house in a tiny village'),
    either('Steal the blanket', 'Have the blanket stolen'),
    either('Talk to animals', 'Speak every language'),
    either('Dumplings forever', 'Tacos forever'),
    either('A love letter', 'A rambling voice message'),
    either('Rain on the window', 'Sun on your face'),
    either('Give up music', 'Give up films'),
    either('A museum with no crowds', 'A night market in full swing'),
    either('One proper dinner', 'Seven small snacks'),
    either('Say sorry first', 'Make a joke first'),
    either('Live in a treehouse', 'Live on a houseboat'),
    either('Visit the past', 'Visit the future'),
    either('Always overdressed', 'Always underdressed'),
    either('A secret handshake', 'A secret language'),
    either('Fireworks', 'Stars'),
    either('Get a surprise party', 'Plan a surprise party'),
    either('An afternoon at the arcade', 'An afternoon at the aquarium'),
    either('Peel the orange', 'Be handed the slices'),
    either('Win and be smug', 'Lose and demand a rematch'),
    either('Fight one giant duck', 'Befriend a hundred tiny ones'),
    either('Lose your keys', 'Lose your phone charger'),
    either('Sweet popcorn', 'Salty popcorn'),
  ],
};
