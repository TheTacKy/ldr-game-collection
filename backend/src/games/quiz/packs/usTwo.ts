import { likely, number, pick, write, type QuizPack } from '../question.js';

export const usTwo: QuizPack = {
  id: 'us-two',
  name: 'Us two',
  about: 'Early days, visits and the bit in between',
  kind: 'personal',
  items: [
    write('What was your first impression of me?', 'When did it change?'),
    write('Which day with me would you live again?', 'Which part would you slow down?'),
    write('What’s a small thing I do that you love?', 'When did you first notice it?'),
    write('Which place feels like ours?', 'What would we order, or do, there?'),
    write('What do you miss most about being in the same place?', 'How can we have a bit of it this week?'),
    write('What should we do first on our next visit?', 'And what should we do second?'),
    write('Which song makes you think of us?', 'Where were we?'),
    write('What’s our best inside joke?', 'Now explain it to a stranger.'),
    pick(
      'What are we best at?',
      ['Talking for hours', 'Eating very well', 'Getting lost', 'Laughing at nothing'],
      'What’s the proof?',
    ),
    pick(
      'Which of our calls do you like best?',
      ['Good-morning ones', 'Far-too-late ones', 'Quiet ones, doing our own thing', 'Eating together on camera'],
      'Which one do you still remember?',
    ),
    pick(
      'What are we like when we travel?',
      ['Beautifully organised', 'Happily lost', 'Always eating', 'Slightly late'],
      'Which trip showed it best?',
    ),
    pick(
      'What’s the best part of a visit?',
      ['The first hug', 'The boring, normal days', 'The first meal', 'Waking up in no hurry'],
      'What do you wish we did more of?',
    ),
    pick(
      'What are you like at goodbyes?',
      ['Tears', 'Jokes', 'One last hug, four times', 'Quick, or I’ll never go'],
      'What makes the next hour easier?',
    ),
    pick(
      'What would you post to me tomorrow?',
      ['A hoodie I’ve worn', 'Your favourite snacks', 'A long letter', 'Something ridiculous'],
      'What would the note say?',
    ),
    pick(
      'It’s our first morning in the same city. What’s the plan?',
      ['Sleeping in', 'The market, then breakfast', 'Unpacking, sort of', 'Nothing, together'],
      'Who’s getting up to make the coffee?',
    ),
    pick(
      'What do you most like to get from me?',
      ['A voice message', 'A photo of your day', 'One long message', 'Twelve short ones'],
      'Which one have you saved?',
    ),
    pick(
      'Where should our next trip be?',
      ['Somewhere warm', 'Somewhere snowy', 'Wherever the food is', 'Back to a favourite'],
      'What’s the one thing we have to do there?',
    ),
    number('How many dates did it take before you were sure?', 1, 20, 'What decided it?'),
    number('How nervous were you on our first date, from 0 to 10?', 0, 10, 'Did you think I noticed?'),
    likely('have fallen first', 'When was it, do you think?'),
    likely('fall asleep on a call and deny it', 'What’s the evidence?'),
    likely('plan the next visit during this one', 'So, when is it?'),
    likely('still have a ticket from an early date', 'Where is it kept?'),
    likely('say “five more minutes” and stay for two hours', 'What do we even talk about?'),
  ],
};
