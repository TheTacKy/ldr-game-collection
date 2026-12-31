import { likely, number, pick, write, type QuizPack } from '../question.js';

export const flirty: QuizPack = {
  id: 'flirty',
  name: 'A little flirty',
  about: 'Blushing allowed',
  kind: 'personal',
  items: [
    write('When did you first want to kiss me?', 'What stopped you, or didn’t?'),
    write('What do I wear that you like best?', 'Should I put it on?'),
    write('What’s the sweetest thing I’ve ever said to you?', 'How did you hide your face?'),
    write('What do you like me to call you?', 'Say it back?'),
    write('Which look of mine gets you every time?', 'Is it this one?'),
    write('What did you first tell your friends about me?', 'What do you tell them now?'),
    write('Where would you take me for a perfect date?', 'How does the evening end?'),
    write('What’s the quickest way to make you blush?', 'Is it working?'),
    pick('What gets you first?', ['A smile', 'A voice', 'A laugh', 'A pair of hands'], 'What was it with me?'),
    pick(
      'Which kiss is the best kind?',
      ['The hello one', 'The goodbye one', 'On the forehead', 'In the rain'],
      'Which one do you remember best?',
    ),
    pick(
      'Where are we slow dancing?',
      ['In the kitchen', 'On a rooftop', 'On a beach', 'On an empty platform'],
      'What’s playing?',
    ),
    pick(
      'How do you flirt?',
      ['Teasing', 'Long looks', 'Terrible jokes', 'By accident'],
      'Can I have a demonstration?',
    ),
    pick(
      'What would you like more of next time?',
      ['Holding hands', 'Very long hugs', 'Sharing a blanket', 'All of it, please'],
      'Who starts?',
    ),
    pick(
      'Which good-night message is the best?',
      ['A sweet one', 'A silly photo', 'A sleepy voice message', 'One that keeps me awake'],
      'What should tonight’s say?',
    ),
    pick(
      'You catch me staring. What do you do?',
      ['Stare back', 'Go bright red', 'Pull a face', 'Come closer'],
      'How often have you caught me?',
    ),
    pick(
      'Which scene should we act out?',
      ['Sharing one umbrella', 'Running through the airport', 'Dancing without music', 'Confessing in the first snow'],
      'Who gets the best line?',
    ),
    pick(
      'What would you most like to steal from me?',
      ['A hoodie', 'The last bite', 'Your side of the bed', 'A kiss'],
      'Do you think I’d notice?',
    ),
    number('How obvious were you when you liked me, from 0 to 10?', 0, 10, 'What was the biggest clue?'),
    number('How many minutes should a proper hello hug last?', 1, 30, 'Who lets go first?'),
    likely('make the first move', 'What would it be?'),
    likely('blush at a message in public', 'What did it say?'),
    likely('go in for a kiss and bump noses', 'Has it happened yet?'),
    likely('practise a smooth line and forget it', 'Do you remember any of it now?'),
    likely('borrow a jumper and never give it back', 'Where is it at this moment?'),
  ],
};
