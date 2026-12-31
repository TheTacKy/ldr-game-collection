import { likely, number, pick, write, type QuizPack } from '../question.js';

export const surface: QuizPack = {
  id: 'surface',
  name: 'Under the surface',
  about: 'Slower ones, for when there’s time',
  kind: 'personal',
  items: [
    write('What makes a place feel like home to you?', 'Where did you last feel it?'),
    write('When do you feel most like yourself?', 'Who’s usually there?'),
    write('What do you need after a bad day?', 'How would I know it was one?'),
    write('What are you prouder of than you let on?', 'What did it take?'),
    write('Which compliment do you still think about?', 'Why did that one stay?'),
    write('What do you find hard to ask for?', 'What would make it easier?'),
    write('What has changed about you since we met?', 'Do you like it?'),
    write('Which fear have you mostly made friends with?', 'What helped?'),
    pick(
      'You’re upset. What helps first?',
      ['A hug', 'Some quiet', 'Talking it through', 'Being made to laugh'],
      'What’s the second thing?',
    ),
    pick(
      'How do you make a big decision?',
      ['By gut feeling', 'With a long list', 'By asking everyone', 'At the last moment'],
      'Which one are you glad about?',
    ),
    pick(
      'What goes round your head at night?',
      ['Things I said', 'Things I didn’t say', 'What comes next', 'Nothing, I’m asleep'],
      'What makes it quieter?',
    ),
    pick(
      'What makes you feel most loved?',
      ['Kind words', 'Unhurried time', 'Small thoughtful things', 'Being held'],
      'Can you remember a time I got it right?',
    ),
    pick(
      'What do you do after a disagreement?',
      ['Talk right away', 'Cool down first', 'Make us both tea', 'Say sorry too fast'],
      'What do you wish I’d do?',
    ),
    pick(
      'Where does your mind go when it’s quiet?',
      ['The past', 'The future', 'A made-up world', 'Nowhere, and it’s lovely'],
      'What’s it like there?',
    ),
    pick(
      'What do people miss when they first meet you?',
      ['I’m softer than I look', 'I’m louder than I look', 'I’m less calm than I look', 'I’m funnier than I look'],
      'How long did it take me to see it?',
    ),
    pick(
      'Which would you like a little more of?',
      ['Courage', 'Patience', 'Rest', 'Adventure'],
      'Where would you start?',
    ),
    pick(
      'What do you do with a compliment?',
      ['Say thank you', 'Argue with it', 'Keep it for years', 'Throw one back, fast'],
      'Can I try one now?',
    ),
    number('How easily do you cry, from 0 to 10?', 0, 10, 'What was the last thing that did it?'),
    number('How easy is it for you to say sorry first, from 0 to 10?', 0, 10, 'What gets in the way?'),
    likely('notice something’s wrong before a word is said', 'What gives it away?'),
    likely('say “I’m fine” when it isn’t true', 'What would be a better thing to say?'),
    likely('forgive first', 'What makes it possible?'),
    likely('remember exactly what was said months ago', 'Which words are you holding on to?'),
    likely('give advice they should be taking themselves', 'What would you tell yourself today?'),
  ],
};
