import { likely, number, pick, write, type QuizPack } from '../question.js';

export const anime: QuizPack = {
  id: 'anime',
  name: 'Anime',
  about: 'Pick a world, a crew and a special move',
  kind: 'everyday',
  items: [
    write('Which anime world would you live in?', 'What’s your job there?'),
    write('Which anime character would be your best friend?', 'What would you do all weekend?'),
    write('Which anime food would you eat right off the screen?', 'Shall we try to cook it?'),
    write('Which Pokémon would you take everywhere?', 'What’s its nickname?'),
    write('Which anime opening do you never skip?', 'Do you sing along?'),
    write('Which Studio Ghibli film feels most like home?', 'Who did you first watch it with?'),
    write('What’s your special move called?', 'Now shout it, please.'),
    write('Which anime would you show a complete beginner?', 'What if they didn’t like it?'),
    pick(
      'Who do you want on your side in a fight?',
      ['Naruto', 'Luffy', 'Goku', 'Tanjiro'],
      'And who would you hate to face?',
    ),
    pick(
      'Which Ghibli place would you stay in?',
      ['The Spirited Away bathhouse', 'Howl’s moving castle', 'Totoro’s forest', 'The bakery in Kiki’s'],
      'What would you do on the first day?',
    ),
    pick(
      'Which partner do you choose?',
      ['Bulbasaur', 'Charmander', 'Squirtle', 'I’d wait for Pikachu'],
      'Have you always picked that one?',
    ),
    pick(
      'What would you do on the Haikyuu!! team?',
      ['Set', 'Spike', 'Dive for everything', 'Shout from the bench'],
      'What would they chant for you?',
    ),
    pick(
      'Who are you in the Spy x Family household?',
      ['Loid', 'Yor', 'Anya', 'Bond, the dog'],
      'So who does that make me?',
    ),
    pick(
      'You find a Death Note. What now?',
      ['Hand it in', 'Hide it for ever', 'Use it for shopping lists', 'Run'],
      'Would you tell me about it?',
    ),
    pick(
      'Who would you train with in Jujutsu Kaisen?',
      ['Gojo', 'Nanami', 'Maki', 'Panda'],
      'How long before you’d want a break?',
    ),
    pick(
      'What’s your ride?',
      ['The Flying Nimbus', 'The Catbus', 'The Going Merry', 'A broom like Kiki’s'],
      'Where are you taking me?',
    ),
    pick(
      'What’s your place in a pirate crew?',
      ['Captain', 'Cook', 'Navigator', 'Eating all the supplies'],
      'What’s our ship called?',
    ),
    number('How many episodes are in “just one more”?', 1, 24, 'Which series did that to you?'),
    number('How hard has an anime made you cry, from 0 to 10?', 0, 10, 'Which scene did it?'),
    likely('charge in without hearing the plan', 'Does it work out anyway?'),
    likely('crack the case before Maomao does', 'What would give the culprit away?'),
    likely('get as lost as Zoro on a straight road', 'Where do we find them in the end?'),
    likely('turn the villain into a friend in one chat', 'What’s the winning line?'),
    likely('eat a Devil Fruit without reading the label', 'Which power would they end up with?'),
  ],
};
