import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { Choice } from '../packs/choice.js';
import { answerTo, match } from './answer.js';
import { Deck } from './deck.js';
import { PACKS } from './packs/index.js';
import { LENGTHS, planFor, type Length, type Slot } from './plan.js';
import type { Question, QuizPack } from './question.js';

interface Asked {
  question: Question;
  /** The name of its pack. */
  pack: string;
  subject: string | null;
  worth: Slot['worth'];
}
/** What's left of a question about one person, to look back at. */
interface Done {
  text: string;
  subject: string;
  answer: string;
  guess: string;
  right: boolean;
  worth: Slot['worth'];
}
/** What each of them picked for a question about them both. */
interface Both {
  text: string;
  picks: Record<string, string>;
}

/** One answers about themselves while the other guesses what they'll say. Some questions are about both. */
export class Quiz implements Game {
  private choice: Choice<Question>;
  private phase: 'choose' | 'answer' | 'mark' | 'reveal' | 'over' = 'choose';
  private length: Length = 'usual';
  private deck: Deck;
  private slots: Slot[] = [];
  private index = 0;
  private now: Asked | null = null;
  private answers = new Map<string, string>();
  private right: boolean | null = null;
  /** The question before this one was skipped. Nobody is told by whom. */
  private skipped = false;
  private history: Done[] = [];
  private both: Both[] = [];
  /** Goes up whenever there's something else to press for, so that a late press can't count for the next one. */
  private turn = 0;

  constructor(
    private table: Table,
    packs: readonly QuizPack[] = PACKS,
  ) {
    this.choice = new Choice(table, 'quiz', packs);
    this.deck = new Deck(table, []);
  }

  private get ids() {
    return this.table.players().map((p) => p.id);
  }
  private guesserOf(subject: string) {
    return this.ids.find((id) => id !== subject) ?? subject;
  }

  stateFor(id: string) {
    const { phase, now, answers, right, history, choice, length, turn, index, slots, skipped } = this;
    const subject = now?.subject ?? null,
      question = now?.question;
    const revealed = phase === 'reveal';
    // The person it's about sees the guess first. The other has to wait for them to show their answer.
    const mayLook = revealed || (phase === 'mark' && id === subject);
    return {
      type: 'state',
      phase,
      choice: choice.stateFor(id),
      length,
      turn,
      index,
      total: slots.length,
      kind: question?.kind ?? null,
      text: question?.id ?? '',
      choices: question?.kind === 'pick' ? question.choices : [],
      min: question?.kind === 'number' ? question.min : 0,
      max: question?.kind === 'number' ? question.max : 0,
      pack: now?.pack ?? null,
      subject,
      skipped,
      worth: now?.worth ?? 1,
      mine: answers.get(id) ?? null,
      answered: [...answers.keys()],
      answers: mayLook ? Object.fromEntries(answers) : null,
      /** Whether the guess matches, if there's nothing to decide. */
      exact: phase === 'mark' && id === subject ? this.exact : null,
      right,
      more: revealed ? question!.more : null,
      /** Points for what they knew about the other. */
      score: Object.fromEntries(
        this.ids.map((p) => [p, history.reduce((sum, h) => sum + (h.right && h.subject !== p ? h.worth : 0), 0)]),
      ),
      history: phase === 'over' ? history : [],
      both: phase === 'over' ? this.both : [],
    };
  }
  playerChanged() {}

  /**
   * `pack` ticks one, `set` picks a length, and `begin` starts with a length and the packs they saw. The rest needs `turn`: `answer`, `skip`,
   * `typing` (only that they are, for the other to see), `mark` (from the person it's about, which shows their answer),
   * `next`, and at the end `again` or `change`.
   */
  receive(from: string, message: Record<string, unknown>) {
    if (isPaused(this.table) || !this.take(from, message)) return;
    tellEveryone(this.table, this);
  }

  private take(from: string, message: Record<string, unknown>): boolean {
    const { type } = message,
      { phase } = this;
    if (phase === 'choose') {
      const length = LENGTHS.find((l) => l === message.length);
      if (type === 'set' && length) {
        this.length = length;
        return true;
      }
      if (type !== 'begin') return this.choice.receive(from, message);
      if (!length || message.picked !== this.choice.picked) return false;
      this.length = length;
      this.begin();
      return true;
    }
    if (message.turn !== this.turn) return false;
    if (phase === 'answer' && type === 'typing') {
      // Passed on by itself, as nothing has changed. Never with any of the words.
      if (this.now!.question.kind === 'write') this.table.sendOthers(from, { type: 'typing', turn: this.turn });
      return false;
    }
    if (phase === 'answer' && type === 'answer') return this.answer(from, message.answer);
    if (phase === 'answer' && type === 'skip') this.ask(true);
    else if (phase === 'mark' && type === 'mark') return this.mark(from, message.right);
    else if (phase === 'reveal' && type === 'next') {
      this.index++;
      this.ask();
    } else if (phase === 'over' && type === 'again') this.begin();
    else if (phase === 'over' && type === 'change') {
      this.phase = 'choose';
      this.turn++;
    } else return false;
    return true;
  }

  private begin() {
    this.deck = new Deck(this.table, this.choice.on);
    this.slots = planFor(this.length, this.deck.left, this.ids, this.table.random);
    this.history = [];
    this.both = [];
    this.index = 0;
    this.ask();
  }

  /** Puts the next question on the table. If somebody skipped so many that there are none left, it's a shorter game. */
  private ask(skipped = false) {
    this.answers.clear();
    this.right = null;
    this.now = null;
    this.skipped = skipped;
    this.turn++;
    while (!this.now && this.index < this.slots.length) {
      const { group, subject } = this.slots[this.index]!;
      const next = this.draw(group);
      if (!next) this.slots.splice(this.index, 1);
      this.fit(next ? this.index + 1 : this.index);
      if (next) this.now = { ...next, subject, worth: this.slots[this.index]!.worth };
    }
    this.phase = this.now ? 'answer' : 'over';
  }

  /** When one kind about one person runs out, the other stands in, but a quick game never asks for typing. */
  private draw(group: Slot['group']) {
    const other = group === 'write' ? 'tap' : group === 'tap' && this.length !== 'quick' ? 'write' : null;
    return this.deck.next(group) ?? (other && this.deck.next(other));
  }

  /**
   * Drops the questions from `from` on that there's nothing left to ask for, evening out how many are about each, and
   * moves each double to the last one still to come about that person.
   */
  private fit(from: number) {
    const { tap, write } = this.deck.left;
    const room = this.length === 'quick' ? tap : tap + write;
    const about = (id: string | null) => this.slots.slice(this.index).filter((slot) => slot.subject === id);
    for (;;) {
      const later = this.slots.slice(from).filter((slot) => slot.subject);
      if (later.length <= room) break;
      // The last one about whoever has the most to come.
      const most = Math.max(...later.map((slot) => about(slot.subject).length));
      const drop = later.findLast((slot) => about(slot.subject).length === most)!;
      this.slots.splice(this.slots.indexOf(drop), 1);
    }
    for (const id of this.ids) about(id).forEach((slot, i, all) => (slot.worth = i === all.length - 1 ? 2 : 1));
  }

  /** They can change their mind until both have answered. */
  private answer(from: string, given: unknown): boolean {
    const answer = answerTo(this.now!.question, given, this.ids);
    if (answer === null || this.answers.get(from) === answer) return false;
    this.answers.set(from, answer);
    if (this.ids.every((id) => this.answers.has(id))) {
      const { question, subject } = this.now!;
      if (!subject) this.both.push({ text: question.id, picks: Object.fromEntries(this.answers) });
      this.phase = subject ? 'mark' : 'reveal';
    }
    return true;
  }

  private get exact(): boolean | null {
    const { question, subject } = this.now!;
    return match(question, this.answers.get(subject!)!, this.answers.get(this.guesserOf(subject!))!);
  }

  private mark(from: string, said: unknown): boolean {
    const { question, subject, worth } = this.now!;
    const right = this.exact ?? said;
    if (from !== subject || typeof right !== 'boolean') return false;
    this.right = right;
    this.history.push({
      text: question.id,
      subject,
      answer: this.answers.get(subject)!,
      guess: this.answers.get(this.guesserOf(subject))!,
      right,
      worth,
    });
    this.phase = 'reveal';
    return true;
  }
}
