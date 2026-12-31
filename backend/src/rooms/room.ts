import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Game, Table } from '../games/game.js';
import { GAMES } from '../games/list.js';
import { Dealer, type Recall } from './dealer.js';
import { RoomError } from './errors.js';
import { asObject, readStep, type Profile } from './input.js';
import type { Look } from './look.js';
import { Notes } from './notes.js';
import { beside, entrance, FLOOR, spotAt, type Point } from './space.js';

/** How long either person's place is held once their connection drops. Any longer, and they'd just make a new room. */
export const AWAY_MS = 60_000;
/** Somebody who never opened the page properly doesn't keep a place for long. */
export const NEVER_CAME_MS = 15_000;
/** From both standing on a game until it starts, so either can still step off. */
export const COUNTDOWN_MS = 3000;

/** Plans something, and returns how to call it off. */
export type Later = (ms: number, run: () => void) => () => void;
/** Two people, for now. They stay a list, so that more can join one day. */
export const SEATS = 2;
/** What one person can float over their own picture, at any time in the room. */
export const REACTIONS = ['hearts', 'like', 'balloons', 'confetti', 'fireworks', 'rain'];
/** Each person may send this many in this long. The rest are ignored. */
const REACTIONS_AT_ONCE = 5,
  REACTIONS_MS = 3000;

/** One person's open connection. */
export interface Line {
  send: (message: object) => void;
  close: () => void;
}
interface Person extends Profile {
  id: string;
  keyHash: Buffer;
  host: boolean;
  line: Line | null;
  /** Goes up on every connection, so the others know to set up video again. */
  session: number;
  awaySince: number;
  camera: boolean;
  mic: boolean;
  place: Point;
  /** The game they are standing still on. */
  at: string | null;
  /** Choosing what to look like, so no game should start under them. */
  dressing: boolean;
  /** When each of their latest reactions was passed on. */
  reacted: number[];
  /** What they've seen on other evenings. Guests have nothing to go by. */
  recall?: Recall;
}

const hash = (text: string) => createHash('sha256').update(text).digest();

/** Who is here, how to reach them, and which game is on. Each game's rules are its own. */
export class Room {
  /** In order of arrival, so the host is always first. */
  private people: Person[] = [];
  private game: { id: string; visit: number; play: Game } | null = null;
  /** Goes up each time a game starts, so messages meant for an earlier one can be told apart. */
  private visit = 0;
  /** What the game being played has planned for later. */
  private plans = new Set<() => void>();
  /** What they've left for each other in a game, which is thrown away before it can be read. */
  private notes = new Notes();
  private dealer = new Dealer(() => Math.random());
  /** The game both are standing on, and when it starts. */
  private soon: { game: string; at: number; cancel: () => void } | null = null;

  constructor(
    readonly code: string,
    private title: string,
    private now: () => number,
    private later: Later,
  ) {}

  /** Adds a person. Only they ever see the returned key. */
  enter({ name, look }: Profile, recall?: Recall) {
    if (this.people.length >= SEATS) throw new RoomError(409, 'This room is full.');
    const key = randomBytes(24).toString('base64url');
    const person: Person = {
      id: randomUUID(),
      name,
      look,
      keyHash: hash(key),
      host: !this.people.length,
      line: null,
      session: 0,
      awaySince: this.now(),
      camera: false,
      mic: false,
      place: entrance(this.people.length),
      at: null,
      dressing: false,
      reacted: [],
      recall,
    };
    this.people.push(person);
    this.tellEveryone();
    return { ...this.seat(person), key };
  }

  /** What someone with the link sees before they come in. */
  door() {
    return { title: this.title, full: this.people.length >= SEATS };
  }

  find(key: string): Person | undefined {
    const given = hash(key);
    return this.people.find((p) => timingSafeEqual(p.keyHash, given));
  }

  seat(person: Person) {
    return {
      code: this.code,
      title: this.title,
      you: person.id,
      host: person.host,
      name: person.name,
      look: person.look,
      floor: FLOOR,
    };
  }

  /** Changes how somebody looks, for both to see. */
  dress(person: Person, look: Look) {
    if (this.game) throw new RoomError(409, 'You can change your look after this game.');
    person.look = look;
    this.tellEveryone();
  }

  connect(person: Person, line: Line) {
    // The same seat opened in a second tab: the newest one wins, and the other must not fight back.
    person.line?.send({ type: 'replaced' });
    person.line?.close();
    Object.assign(person, { line, session: person.session + 1, camera: false, mic: false, dressing: false });
    this.consider();
    this.tellEveryone();
    this.game?.play.playerChanged(person.id, 'back');
  }

  disconnect(person: Person, line: Line) {
    if (person.line !== line) return;
    Object.assign(person, { line: null, awaySince: this.now(), camera: false, mic: false, dressing: false });
    this.consider();
    this.tellEveryone();
    this.game?.play.playerChanged(person.id, 'away');
  }

  remove(person: Person) {
    this.people = this.people.filter((p) => p !== person);
    this.notes.left(person.id);
    person.line?.close();
    if (this.people.length < 2) this.stepOut(); // Nothing here is for one.
    this.consider();
    this.tellEveryone();
    this.game?.play.playerChanged(person.id, 'left');
  }

  close() {
    for (const { line } of this.people) {
      line?.send({ type: 'closed' });
      line?.close();
    }
    this.people = [];
    this.dropGame();
    this.consider();
  }

  /** When this person's place is given up, or null while they are connected. */
  private awayUntil({ line, session, awaySince }: Person): number | null {
    return line ? null : awaySince + (session ? AWAY_MS : NEVER_CAME_MS);
  }

  /** Lets go of people who have been away too long. Returns false once the host has gone. */
  sweep(): boolean {
    for (const p of [...this.people]) {
      const until = this.awayUntil(p);
      if (until !== null && this.now() >= until) this.remove(p);
    }
    return !!this.people[0]?.host;
  }

  receive(person: Person, line: Line, input: unknown) {
    // Removed, or replaced by a newer connection, while this one is still closing.
    if (person.line !== line || !this.people.includes(person)) return;
    const message = asObject(input);
    switch (message.type) {
      case 'time':
        return person.line?.send({
          type: 'time',
          sent: message.sent,
          now: this.now(),
        });
      case 'walk': {
        const step = !this.game && readStep(message, FLOOR);
        if (!step) return;
        const { place, still, to } = step,
          at = still ? (spotAt(place)?.id ?? null) : null,
          moved = at !== person.at;
        Object.assign(person, { place, at });
        // Only passed on, never kept: whoever joins later hears it with the next step, if the walk is still on.
        const walk = { type: 'walk', id: person.id, ...place, ...(to && { to }) };
        for (const p of this.people) if (p !== person) p.line?.send(walk);
        // Steps come many times a second, so the whole room is only sent when something else changes.
        if (this.consider() || moved) this.tellEveryone();
        return;
      }
      case 'camera':
        person.camera = message.on === true;
        this.consider();
        return this.tellEveryone();
      case 'mic':
        person.mic = message.on === true;
        return this.tellEveryone();
      case 'dressing':
        person.dressing = message.on === true;
        this.consider();
        return this.tellEveryone();
      case 'react':
        return this.react(person, message.kind);
      case 'play':
        if (message.visit === this.game?.visit) this.game?.play.receive(person.id, asObject(message.message));
        return;
      case 'state':
        if (this.game && message.visit === this.game.visit)
          this.sendPlay(person, this.game.visit, this.game.play.stateFor(person.id));
        return;
      case 'back':
        if (this.game && message.visit === this.game.visit) this.endGame();
        return;
      case 'opened':
        this.notes.opened(person.id);
        return this.tellEveryone();
      case 'remove': {
        const guest = this.people.find((p) => p.id === message.id);
        if (!person.host || !guest || guest === person) return;
        guest.line?.send({ type: 'removed' });
        return this.remove(guest);
      }
      case 'signal':
        // Video set-up messages, passed on unread.
        return this.people
          .find((p) => p.id === message.to)
          ?.line?.send({ type: 'signal', from: person.id, data: message.data });
    }
  }

  private react(person: Person, kind: unknown) {
    if (typeof kind !== 'string' || !REACTIONS.includes(kind)) return;
    const recent = person.reacted.filter((at) => at > this.now() - REACTIONS_MS);
    if (recent.length >= REACTIONS_AT_ONCE) return;
    person.reacted = [...recent, this.now()];
    for (const p of this.people) p.line?.send({ type: 'react', from: person.id, kind });
  }

  startGame(id: string) {
    const open = GAMES.find((game) => game.id === id)?.open;
    if (!open || this.game || this.people.length < 2) return;
    const visit = ++this.visit;
    this.soon?.cancel();
    this.soon = null;
    this.game = { id, visit, play: open(this.table(visit)) };
    this.tellEveryone();
  }

  private endGame() {
    this.stepOut();
    this.tellEveryone();
  }
  /** Ends the game, with everybody standing beside its spot. */
  private stepOut() {
    const spot = FLOOR.spots.find((s) => s.id === this.game?.id);
    this.dropGame();
    if (spot) this.people.forEach((p, i) => Object.assign(p, { place: beside(spot, i), at: null }));
  }

  private dropGame() {
    this.game = null;
    this.plans.forEach((cancel) => cancel());
    this.plans.clear();
  }

  /** The game that both people are waiting for on its spot, if it can be played right now. */
  private wanted(): string | null {
    const [first] = this.people;
    if (this.game || this.people.length < 2 || !first?.at) return null;
    const spot = FLOOR.spots.find((s) => s.id === first.at);
    const fits = this.people.every(
      (p) => p.line && !p.dressing && p.at === first.at && (p.camera || !spot?.needsCameras),
    );
    return spot && fits ? spot.id : null;
  }
  /** Starts or stops the countdown to match where everybody is. Returns whether that changed anything. */
  private consider(): boolean {
    const game = this.wanted();
    if (game === (this.soon?.game ?? null)) return false;
    this.soon?.cancel();
    this.soon = game
      ? { game, at: this.now() + COUNTDOWN_MS, cancel: this.later(COUNTDOWN_MS, () => this.startGame(game)) }
      : null;
    return true;
  }

  /** What one game gets to see and use of this room. */
  private table(visit: number): Table {
    const sendTo = (wanted: (id: string) => boolean, message: object) => {
      for (const p of this.people) if (wanted(p.id)) this.sendPlay(p, visit, message);
    };
    return {
      visit,
      now: this.now,
      players: () => this.people.map(({ id, host, line }) => ({ id, host, here: !!line })),
      random: Math.random,
      later: (ms, run) => {
        const cancel = this.later(ms, () => {
          this.plans.delete(cancel);
          run();
        });
        this.plans.add(cancel);
        return () => {
          this.plans.delete(cancel);
          cancel();
        };
      },
      deal: (list, keys, count) =>
        this.dealer.deal(
          list,
          keys,
          count,
          this.people.flatMap((p) => p.recall ?? []),
        ),
      send: (to, message) => sendTo((id) => id === to, message),
      sendAll: (message) => sendTo(() => true, message),
      sendOthers: (from, message) => sendTo((id) => id !== from, message),
      leaveNote: (from, text) => {
        const [writer, reader] = [true, false].map((mine) => this.people.find((p) => (p.id === from) === mine));
        if (writer && reader) this.notes.leave(reader.id, { from: writer.name, text });
      },
    };
  }
  private sendPlay(person: Person, visit: number, message: object) {
    person.line?.send({ type: 'play', visit, message });
  }

  private tellEveryone() {
    if (!this.game && this.people.length === SEATS && this.people.every((p) => p.line)) this.notes.deliver();
    const people = this.people.map((person) => {
      const { id, name, look, host, line, session, camera, mic, place, at, dressing } = person;
      return {
        id,
        name,
        look,
        host,
        here: !!line,
        session,
        awayUntil: this.awayUntil(person),
        camera,
        mic,
        place,
        at,
        dressing,
      };
    });
    const message = {
      type: 'room',
      title: this.title,
      people,
      soon: this.soon && { game: this.soon.game, at: this.soon.at },
      game: this.game && { id: this.game.id, visit: this.game.visit },
    };
    for (const p of this.people) p.line?.send({ ...message, notes: this.notes.for(p.id) });
  }
}
