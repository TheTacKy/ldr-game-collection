import { newCode, readCode } from './codes.js';
import type { Recall } from './dealer.js';
import { closed, RoomError } from './errors.js';
import { asObject, readLook, readProfile } from './input.js';
import { Room, type Later, type Line } from './room.js';

const MAX_ROOMS = 1000;
const timer: Later = (ms, run) => {
  const id = setTimeout(run, ms);
  return () => clearTimeout(id);
};

/** Every open room, held in memory. They do not survive a restart. */
export class Rooms {
  private rooms = new Map<string, Room>();
  constructor(
    private now: () => number = Date.now,
    private later: Later = timer,
  ) {}

  /** `recall` is what they've seen before, if they have an account. */
  create(input: unknown, recall?: Recall) {
    const profile = readProfile(input);
    if (this.rooms.size >= MAX_ROOMS)
      throw new RoomError(503, 'Every room is in use right now. Try again in a few minutes.');
    let code = newCode();
    while (this.rooms.has(code)) code = newCode();
    const room = new Room(code, `${profile.name}’s room`, this.now, this.later);
    this.rooms.set(code, room);
    return room.enter(profile, recall);
  }

  /** Whoever has the link can come in while there's space. */
  join(code: string, input: unknown, recall?: Recall) {
    return this.open(code).enter(readProfile(input), recall);
  }

  /** Lets someone with the link see whose door it is, without coming in. */
  knock(code: string) {
    return this.open(code).door();
  }

  /** Lets someone who reloaded or reopened the page back into their own place. `here` says whether it's in use. */
  resume(code: string, key: string) {
    const { room, person } = this.find(code, key);
    return { ...room.seat(person), here: !!person.line };
  }

  dress(code: string, key: string, input: unknown) {
    const { room, person } = this.find(code, key);
    room.dress(person, readLook(asObject(input).look));
  }

  /** The room closes when its host leaves. */
  leave(code: string, key: string) {
    const { room, person } = this.find(code, key);
    if (person.host) this.close(room);
    else room.remove(person);
  }

  connect(code: string, key: string, line: Line) {
    const { room, person } = this.find(code, key);
    room.connect(person, line);
    return {
      receive: (message: unknown) => room.receive(person, line, message),
      disconnect: () => room.disconnect(person, line),
    };
  }

  /** For the tests. Everybody else needs a key. */
  get(code: string) {
    return this.rooms.get(code);
  }

  sweep() {
    for (const room of this.rooms.values()) if (!room.sweep()) this.close(room);
  }

  private close(room: Room) {
    this.rooms.delete(room.code);
    room.close();
  }
  private open(text: string): Room {
    const code = readCode(text);
    const room = code && this.rooms.get(code);
    if (!room) throw closed();
    return room;
  }
  private find(code: string, key: string) {
    const room = this.open(code);
    const person = room.find(key);
    // The same answer as for a missing room, so nobody can probe for them.
    if (!person) throw closed();
    return { room, person };
  }
}
