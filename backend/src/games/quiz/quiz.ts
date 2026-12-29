import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { GUESSING, LIKELY } from './questions.js';

const LONGEST_ANSWER = 80;
/** After four guesses each time, one question about them both. */
const ROUNDS = 2;
const GUESSES = 4;

type Question = { text: string } & ({ kind: 'guess'; subject: string } | { kind: 'likely' });

/** One answers about themselves while the other guesses what they'll say. */
export class Quiz implements Game {
  private questions: Question[] = [];
  private index = 0;
  private answers = new Map<string, string>();
  private right: boolean | null = null;
  private score: Record<string, number> = {};

  constructor(private table: Table) {
    this.deal();
  }

  private deal() {
    const ids = this.table.players().map((p) => p.id);
    const first = Math.floor(this.table.random() * ids.length);
    this.questions = [];
    for (let round = 0; round < ROUNDS; round++) {
      for (let i = 0; i < GUESSES; i++)
        this.questions.push({
          kind: 'guess',
          subject: ids[(first + i) % ids.length]!,
          text: GUESSING[this.table.draw('quiz-guess', GUESSING.length)]!,
        });
      this.questions.push({ kind: 'likely', text: LIKELY[this.table.draw('quiz-likely', LIKELY.length)]! });
    }
    this.score = Object.fromEntries(ids.map((id) => [id, 0]));
    this.index = 0;
    this.clear();
  }
  private clear() {
    this.answers.clear();
    this.right = null;
  }
  private get allIn() {
    return this.table.players().every((p) => this.answers.has(p.id));
  }

  stateFor(id: string) {
    const { questions, index, answers, right, score } = this;
    const question = questions[index];
    const phase = !question ? 'over' : this.allIn ? 'reveal' : 'answer';
    return {
      type: 'state',
      phase,
      index,
      total: questions.length,
      kind: question?.kind ?? null,
      text: question?.text ?? '',
      subject: question?.kind === 'guess' ? question.subject : null,
      mine: answers.get(id) ?? null,
      answered: [...answers.keys()],
      // Nobody gets the other answer early, so there's nothing to peek at.
      answers: phase === 'reveal' ? Object.fromEntries(answers) : null,
      right,
      score,
    };
  }
  playerChanged() {}

  receive(from: string, { type, index, answer, right }: Record<string, unknown>) {
    const question = this.questions[this.index];
    if (isPaused(this.table)) return;
    if (!question) {
      if (type !== 'again') return;
      this.deal();
      return tellEveryone(this.table, this);
    }
    if (index !== this.index) return;
    if (type === 'answer' && !this.allIn && typeof answer === 'string') {
      const text = answer.trim().slice(0, LONGEST_ANSWER);
      if (!text || (question.kind === 'likely' && !this.table.players().some((p) => p.id === text))) return;
      this.answers.set(from, text);
    } else if (type === 'mark' && this.allIn && question.kind === 'guess' && this.right === null) {
      if (from !== question.subject || typeof right !== 'boolean') return;
      this.right = right;
      const guesser = this.table.players().find((p) => p.id !== from);
      if (right && guesser) this.score[guesser.id]!++;
    } else if (type === 'next' && this.allIn && (question.kind === 'likely' || this.right !== null)) {
      this.index++;
      this.clear();
    } else return;
    tellEveryone(this.table, this);
  }
}
