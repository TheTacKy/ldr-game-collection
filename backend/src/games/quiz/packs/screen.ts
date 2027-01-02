import { likely, number, pick, write, type QuizPack } from '../question.js';

export const screen: QuizPack = {
  id: 'screen',
  name: 'Shows, music and games',
  about: 'Films, K-dramas, K-pop and controllers',
  kind: 'everyday',
  items: [
    write('What’s your comfort film?', 'When do you reach for it?'),
    write('Which song always gets you dancing?', 'Show me the move?'),
    write('Which K-drama or series would you live inside?', 'Who’s your neighbour?'),
    write('Which game has eaten most of your hours?', 'Do you regret a single one?'),
    write('Which film or show do you quote the most?', 'Give me the line.'),
    write('Which act would you cross the world to see live?', 'Which song do you need them to play?'),
    write('Which fictional character are you most like?', 'In a good way, or a worrying way?'),
    write('Which show would you love to see again for the first time?', 'Shall we watch it together?'),
    pick(
      'Which K-drama character are you?',
      ['Cold, then very soft', 'Sunny and stubborn', 'The loyal second lead', 'The funny best friend'],
      'What’s happening in your episode one?',
    ),
    pick(
      'The next episode starts in five seconds. What do you do?',
      ['Let it', 'Promise it’s the last', 'Bed, like a grown-up', 'I’m asleep already'],
      'What’s the latest you’ve stayed up for one?',
    ),
    pick(
      'What’s your role in our K-pop group?',
      ['Main vocal', 'Main dancer', 'Rapper', 'Funny on variety shows'],
      'What’s the group called?',
    ),
    pick('Who do you play in Mario Kart?', ['Mario or Luigi', 'Peach', 'Yoshi', 'Toad'], 'Which track is yours?'),
    pick(
      'How do you play a big game?',
      ['Every side quest', 'Straight to the ending', 'Decorating my house', 'Watching you play it'],
      'Which one did you never finish?',
    ),
    pick(
      'How do you feel about subtitles?',
      ['Always on', 'Only when I need them', 'They distract me'],
      'What’s the best thing you’ve watched with them?',
    ),
    pick(
      'What’s your cinema snack?',
      ['Sweet popcorn', 'Salty popcorn', 'Nachos', 'Something I smuggled in'],
      'Does it survive the trailers?',
    ),
    pick(
      'It’s a scary film. Where are you?',
      ['Behind a cushion', 'Laughing', 'Explaining the plot', 'In another room'],
      'Which one still gets to you?',
    ),
    pick(
      'Where do we find you at a concert?',
      ['Right at the front', 'In a seat, thank you', 'Dancing at the back', 'In the merch queue'],
      'What’s the best one you’ve been to?',
    ),
    number('How many times have you seen your favourite film?', 1, 50, 'Do you still notice new things?'),
    number('How much do spoilers bother you, from 0 to 10?', 0, 10, 'What was once spoiled for you?'),
    likely('cry before the sad part has started', 'What set you off last time?'),
    likely('learn a whole dance and only remember the hands', 'Which song would it be?'),
    likely('fall for the second lead every time', 'Which one deserved better?'),
    likely('throw a blue shell at the person they love', 'Would you be sorry?'),
    likely('watch ahead and act surprised', 'How good is the acting?'),
  ],
};
