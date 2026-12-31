import type { Question } from './question.js';

const LONGEST = 100;

/** What somebody answered, as it will be shown, or null if it isn't an answer to this. */
export function answerTo(question: Question, answer: unknown, ids: readonly string[]): string | null {
  if (question.kind === 'number') {
    const fits = Number.isInteger(answer) && (answer as number) >= question.min && (answer as number) <= question.max;
    return fits ? String(answer) : null;
  }
  if (typeof answer !== 'string') return null;
  if (question.kind === 'write') return tidy(answer);
  return (question.kind === 'pick' ? question.choices : ids).includes(answer) ? answer : null;
}

/** On one line, and not too long. Null if there's nothing to see in it. */
function tidy(text: string): string | null {
  const line = text
    .slice(0, LONGEST * 4)
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();
  let out = '';
  // By what people see as one character, so that no emoji is cut in half.
  for (const { segment } of new Intl.Segmenter().segment(line)) {
    if (out.length + segment.length > LONGEST) break;
    out += segment;
  }
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(out) ? out.trim() : null;
}

/** Whether two answers match, when there's no arguing about it. Null leaves it to the person it's about. */
export function match(question: Question, answer: string, guess: string): boolean | null {
  const same = answer.toLowerCase() === guess.toLowerCase();
  return same || question.kind === 'pick' ? same : null;
}
