import { likely, number, pick, write, type QuizPack } from '../question.js';

export const festivals: QuizPack = {
  id: 'festivals',
  name: 'Festivals',
  about: 'Lanterns, lights and far too much food',
  kind: 'everyday',
  items: [
    write('Which festival do you look forward to most?', 'What’s the first sign that it’s coming?'),
    write('Which dish has to be on the table at a celebration?', 'Who’s allowed to make it?'),
    write('Which festive tradition would you never skip?', 'Where did it start?'),
    write('Which festival far from home would you love to see?', 'What would you want to do there?'),
    write('What’s the best present you’ve ever been given?', 'How did they know?'),
    write('At Tanabata, people hang up written wishes. What’s yours?', 'Can I help with it?'),
    pick(
      'Which mooncake do you reach for?',
      ['Lotus seed', 'Red bean', 'Salted egg yolk', 'Snow skin'],
      'Who gets the other half?',
    ),
    pick(
      'What’s your job at a Lunar New Year dinner?',
      ['Folding dumplings', 'Greeting everyone', 'Entertaining the little ones', 'Testing the food, often'],
      'What would you put in the middle of the table?',
    ),
    pick(
      'Which one would you throw yourself into?',
      ['Songkran, for the water', 'Holi, for the colours', 'Halloween, for the costumes', 'Carnival, for the dancing'],
      'What are you wearing for it?',
    ),
    pick(
      'When do your decorations go up?',
      ['Months early', 'The week before', 'The night before', 'They never came down'],
      'Which one comes out every year?',
    ),
    pick(
      'How do your presents look?',
      ['Sharp corners, neat bow', 'Mostly sticky tape', 'It’s in a gift bag', 'Somebody else wrapped it'],
      'What’s the hardest thing you’ve wrapped?',
    ),
    pick(
      'What gets to you at a celebration?',
      ['The speeches', 'The lanterns and lights', 'Everybody in one room', 'The food running out'],
      'Who notices first?',
    ),
    pick(
      'It’s midnight on New Year’s Eve. Where are you?',
      ['In a huge crowd', 'On a rooftop', 'At home in socks', 'Fast asleep'],
      'Which year was the best one?',
    ),
    pick(
      'What do you buy first at a night of food stalls?',
      ['Takoyaki', 'Hotteok', 'Churros', 'Roasted chestnuts'],
      'Do we share, or get one each?',
    ),
    number('How many days ahead do you buy presents?', 0, 60, 'What’s your best last-minute one?'),
    number('How much do you love dressing up, from 0 to 10?', 0, 10, 'What’s the best costume you’ve worn?'),
    likely('open a present early and wrap it up again', 'What gave them away?'),
    likely('get soaked first in a water fight', 'Brave, or just slow?'),
    likely('eat the decorations', 'Which ones look the tastiest?'),
    likely('still be celebrating a week later', 'What’s keeping the party going?'),
  ],
};
