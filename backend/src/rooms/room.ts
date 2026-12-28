import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { RoomError } from './errors.js';
import { asObject, readPicks, readSceneChange, readStrip, type Scene, type Size, type StripChoice } from './input.js';

/** A host may switch apps to send the link, so their place is held for longer. */
export const HOST_AWAY_MS = 5 * 60_000;
export const GUEST_AWAY_MS = 60_000;
/** Somebody who never opened the page properly doesn't keep a place for long. */
export const NEVER_CAME_MS = 15_000;
/** In a full room, a friend who has been away this long gives up their place to someone at the door. */
export const GIVE_WAY_MS = 5000;
/** Everybody sends video to everybody, which stops working well in bigger groups. */
export const MAX_PEOPLE = 8;
/** Time for every screen to slide to the photo page before the first countdown. */
export const START_DELAY_MS = 2000;

/** One person's open connection. */
export interface Line {
  send: (message: object) => void;
  close: () => void;
}
interface Person {
  id: string;
  keyHash: Buffer;
  host: boolean;
  ready: boolean;
  line: Line | null;
  /** Goes up on every connection, so the others know to set up video again. */
  session: number;
  awaySince: number;
}

const hash = (text: string) => createHash('sha256').update(text).digest();

export class Room {
  /** In order of arrival, so the host is always first. */
  private people: Person[] = [];
  private strip: StripChoice = { layout: '1x4', title: true, date: true };
  private scene: Scene = { background: 'original', room: null, places: {} };
  /** What's on the strip from this round, once somebody has picked. */
  private picked: ReturnType<typeof readPicks> = null;
  /** Goes up by one each time everybody is ready and photos start. */
  private round = 0;

  constructor(
    readonly code: string,
    private title: string,
    private size: Size,
    private now: () => number,
  ) {}

  /** Adds a person. Only they ever see the returned key. */
  enter() {
    const limit = this.size === 2 ? 2 : MAX_PEOPLE;
    if (this.people.length >= limit) {
      const absent = this.people.find((p) => !p.host && !p.line && this.now() - p.awaySince >= GIVE_WAY_MS);
      if (absent) this.remove(absent);
    }
    if (this.people.length >= limit) throw new RoomError(409, 'This room is full.');
    const key = randomBytes(24).toString('base64url');
    const person: Person = {
      id: randomUUID(),
      keyHash: hash(key),
      host: !this.people.length,
      ready: false,
      line: null,
      session: 0,
      awaySince: this.now(),
    };
    this.people.push(person);
    this.tellEveryone();
    return { ...this.seat(person), key };
  }

  find(key: string): Person | undefined {
    const given = hash(key);
    return this.people.find((p) => timingSafeEqual(p.keyHash, given));
  }

  seat(person: Person) {
    return {
      code: this.code,
      title: this.title,
      size: this.size,
      you: person.id,
      host: person.host,
    };
  }

  change(person: Person, title: string, size: Size) {
    if (!person.host) throw new RoomError(403, 'Only the host can change the room.');
    if (size === 2 && this.people.length > 2)
      throw new RoomError(409, `${this.people.length} people are already here.`);
    this.title = title;
    this.size = size;
    this.tellEveryone();
    return { title, size };
  }

  connect(person: Person, line: Line) {
    // The same seat opened in a second tab: the newest one wins, and the other must not fight back.
    person.line?.send({ type: 'replaced' });
    person.line?.close();
    Object.assign(person, { line, ready: false, session: person.session + 1 });
    this.tellEveryone();
  }

  disconnect(person: Person, line: Line) {
    if (person.line !== line) return;
    Object.assign(person, { line: null, ready: false, awaySince: this.now() });
    this.tellEveryone();
  }

  remove(person: Person) {
    this.people = this.people.filter((p) => p !== person);
    delete this.scene.places[person.id];
    person.line?.close();
    this.tellEveryone();
    this.startIfReady(); // Everybody may have been waiting for just this person.
  }

  close() {
    for (const { line } of this.people) {
      line?.send({ type: 'closed' });
      line?.close();
    }
    this.people = [];
  }

  /** Lets go of people who have been away too long. Returns false once the host has gone. */
  sweep(): boolean {
    for (const p of [...this.people]) {
      const patience = !p.session ? NEVER_CAME_MS : p.host ? HOST_AWAY_MS : GUEST_AWAY_MS;
      if (!p.line && this.now() - p.awaySince >= patience) this.remove(p);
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
      case 'ready':
        // A late "ready" from the round that just started must not count towards the next one.
        if (message.round !== this.round) return;
        person.ready = message.ready === true;
        this.tellEveryone();
        return this.startIfReady();
      case 'strip': {
        const strip = person.host && readStrip(message.strip);
        if (strip) {
          this.strip = strip;
          this.tellEveryone();
        }
        return;
      }
      case 'scene': {
        const change = readSceneChange(message.change, (id) => this.people.some((p) => p.id === id));
        if (!change) return;
        const { place, ...rest } = change;
        Object.assign(this.scene, rest);
        if (place) {
          const { id, ...spot } = place;
          this.scene.places[id] = spot;
        }
        // Also back to the sender, so two people choosing at once end on the same. Not a drag, which would jump about.
        if (Object.keys(rest).length) person.line?.send({ type: 'scene', change: rest });
        return this.tellOthers(person, { type: 'scene', change });
      }
      case 'stop':
        if (message.round === this.round) this.tellOthers(person, { type: 'stop', round: this.round });
        return;
      case 'picks': {
        const picked = readPicks(message);
        if (!picked || message.round !== this.round) return;
        this.picked = picked;
        // Also back to the sender: when two people pick at once, everybody ends on the same one.
        return this.tellAll({ type: 'picks', from: person.id, round: this.round, ...picked });
      }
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

  private startIfReady() {
    if (this.people.length < 2 || !this.people.every((p) => p.ready)) return;
    this.round++;
    this.picked = null;
    for (const p of this.people) p.ready = false;
    this.tellEveryone();
    this.tellAll({
      type: 'start',
      round: this.round,
      at: this.now() + START_DELAY_MS,
      scene: this.scene,
      strip: this.strip,
      people: this.people.map((p) => p.id),
    });
  }

  private tellEveryone() {
    const people = this.people.map(({ id, host, ready, line, session }) => ({
      id,
      host,
      ready,
      here: !!line,
      session,
    }));
    this.tellAll({
      type: 'lobby',
      title: this.title,
      strip: this.strip,
      scene: this.scene,
      round: this.round,
      picked: this.picked,
      people,
    });
  }
  private tellAll(message: object) {
    for (const p of this.people) p.line?.send(message);
  }
  private tellOthers(person: Person, message: object) {
    for (const p of this.people) if (p !== person) p.line?.send(message);
  }
}
