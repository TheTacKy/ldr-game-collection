import { isPaused, tellEveryone, type Game, type Table } from '../game.js';
import { Doodles } from './doodles.js';
import { Ideas } from './ideas.js';
import {
  isFilter,
  isFrame,
  isIndex,
  isTimer,
  photosFor,
  readLine,
  readPicks,
  readSceneChange,
  readStrip,
} from './input.js';
import type { Scene, StripChoice } from './input.js';
import { Retake } from './retake.js';

/** Time for every screen to slide to the photo page before the first countdown. */
export const START_DELAY_MS = 2000;
/** After each count, a moment to see the flash. */
const FLASH_MS = 1200;
/** A second more when there's an idea to read, and to get into position for. */
const IDEA_MS = 1000;
/** From one photo to the next, with a count of three. */
export const EVERY_MS = 3000 + FLASH_MS;
/** A little longer than a device waits for the other's photo. */
const RETAKE_LIMIT_MS = 35_000;
/** More rounds than anybody takes in one visit, so no two visits share a round number. */
const ROUNDS_PER_VISIT = 1000;

/** Two people pose in one scene, are photographed at the same moment, and pick the best together. */
export class Photobooth implements Game {
  private ready = new Set<string>();
  private strip: StripChoice = { layout: '1x4', title: true, date: true };
  private scene: Scene = { background: 'original', room: null, places: {} };
  /** What's on the strip from this round, once somebody has picked. */
  private picked: ReturnType<typeof readPicks> = null;
  /** Goes up by one each time photos start, also for one taken again. */
  private round: number;
  /** The round of the whole set, which stays the same when one of its photos is taken again. */
  private set: number;
  /** How many seconds are counted before each photo. */
  private timer = 3;
  /** Whether each of their devices also films the moments before each photo. Only once both are ready with it on. */
  private clip = false;
  /** Until the host has chosen a strip. */
  private fresh = true;
  /** Whether either of them may have photos to lose. */
  private taken = false;
  private ideas: Ideas;
  /** The latest whole set: when it was taken, and how. No photos means there isn't one. */
  private shoot = {
    at: 0,
    every: EVERY_MS,
    count: 3,
    photos: 0,
    scene: this.scene,
    strip: this.strip,
    people: [] as string[],
  };
  private retake: Retake;
  private doodles = new Doodles();
  private cancel: (() => void) | null = null;
  /** The strip's colour, what is done to its photos, and their own words on it. */
  private frame = 'white';
  private filter = 'none';
  private line = '';
  /** Who wrote that, so that nobody's typing is replaced by an older version of itself. */
  private lineBy: string | null = null;

  constructor(private table: Table) {
    this.ideas = new Ideas(table);
    this.retake = new Retake(table);
    this.round = this.set = table.visit * ROUNDS_PER_VISIT;
  }

  stateFor(id: string) {
    const { strip, scene, round, set, timer, clip, picked, fresh, taken, frame, line, lineBy, ideas, retake } = this;
    return {
      type: 'booth',
      strip,
      scene,
      round,
      set,
      timer,
      clip,
      picked,
      ready: [...this.ready],
      fresh,
      taken,
      frame,
      filter: this.filter,
      line,
      lineBy,
      prompts: ideas.on,
      choice: ideas.choice.stateFor(id),
      // The secrets here: the other's cue is only sent once that photo has been taken.
      halves: ideas.halves(this.photosTaken()),
      retake: retake.asked,
      retaken: retake.kept,
      // What each of them drew on the strip, and the layout it was drawn on.
      doodles: this.doodles.all,
      sheet: this.doodles.sheet,
    };
  }
  private photosTaken() {
    const { at, every, photos } = this.shoot;
    return Math.min(photos, Math.max(0, Math.floor((this.table.now() - at) / every)));
  }

  /** Whether the last photo of the set has been taken. */
  private isWhole() {
    const { at, every, count, photos } = this.shoot;
    return this.table.now() >= at + (photos - 1) * every + count * 1000;
  }

  playerChanged(id: string, how: 'back' | 'away' | 'left') {
    this.ready.delete(id);
    if (how === 'left') delete this.scene.places[id];
    if (this.retake.isGoing) this.stopRetake();
    else if (how === 'left') this.retake.end();
    // Nobody poses alone. Once all the photos are taken, the website keeps them, and so it does a new one that both have.
    else if (this.taken && this.retake.kept !== this.round) {
      this.stopped();
      this.table.sendAll({ type: 'stop', round: this.round });
    }
    this.tellEveryone();
  }
  /** The photos that were left won't be taken, so what they were about stays secret. */
  private stopped() {
    if (!this.isWhole()) {
      this.ideas.forget();
      this.shoot.photos = 0;
    }
  }
  /** Both keep the old photo. */
  private stopRetake() {
    this.retake.end();
    this.table.sendAll({ type: 'stop', round: this.round });
  }

  receive(from: string, message: Record<string, unknown>) {
    const { table } = this;
    const player = table.players().find((p) => p.id === from);
    if (!player) return;
    switch (message.type) {
      case 'ready':
        // A late "ready" from the round that just started must not count towards the next one.
        if (message.round !== this.round) return;
        if (message.ready !== true) this.ready.delete(from);
        // Nor may anybody be ready for ideas, a timer or a clip they haven't seen.
        else if (
          message.picked === this.ideas.choice.picked &&
          message.prompts === this.ideas.on &&
          message.timer === this.timer &&
          message.clip === this.clip
        )
          this.ready.add(from);
        else return;
        this.tellEveryone();
        return this.startIfReady();
      case 'strip': {
        const strip = player.host && readStrip(message.strip);
        if (!strip) return;
        this.strip = strip;
        this.fresh = false;
        return this.tellEveryone();
      }
      case 'scene': {
        const change = readSceneChange(message.change, (id) => table.players().some((p) => p.id === id));
        if (!change) return;
        const { place, ...rest } = change;
        Object.assign(this.scene, rest);
        if (place) {
          const { id, ...spot } = place;
          this.scene.places[id] = spot;
        }
        // Also back to the sender, so two people choosing at once end on the same. Not a drag, which would jump about.
        if (Object.keys(rest).length) table.send(from, { type: 'scene', change: rest });
        return table.sendOthers(from, { type: 'scene', change });
      }
      case 'pack': {
        const { choice } = this.ideas,
          before = choice.picked;
        if (!choice.receive(from, message)) return;
        if (choice.picked !== before) this.ready.clear();
        return this.tellEveryone();
      }
      case 'prompts':
        if (typeof message.on !== 'boolean' || message.on === this.ideas.on) return;
        this.ideas.on = message.on;
        this.ready.clear();
        return this.tellEveryone();
      case 'timer':
        if (!isTimer(message.seconds) || message.seconds === this.timer) return;
        this.timer = message.seconds;
        this.ready.clear();
        return this.tellEveryone();
      case 'clip':
        if (typeof message.on !== 'boolean' || message.on === this.clip) return;
        this.clip = message.on;
        this.ready.clear();
        return this.tellEveryone();
      case 'frame':
        if (!isFrame(message.frame)) return;
        this.frame = message.frame;
        return this.tellEveryone();
      case 'filter':
        if (!isFilter(message.filter)) return;
        this.filter = message.filter;
        return this.tellEveryone();
      case 'line': {
        const line = readLine(message.line);
        if (line === null) return;
        this.line = line;
        this.lineBy = from;
        return this.tellEveryone();
      }
      case 'stop':
        if (message.round !== this.round) return;
        if (this.retake.isGoing) return this.stopRetake();
        this.stopped();
        return table.sendOthers(from, { type: 'stop', round: this.round });
      case 'picks': {
        const picked = readPicks(message);
        if (!picked || message.round !== this.set) return;
        this.picked = picked;
        // Also back to the sender: when two people pick at once, both end on the same one.
        table.sendAll({ type: 'picks', from, round: this.set, ...picked });
        if (this.doodles.move(picked.layout)) this.tellEveryone();
        return;
      }
      case 'retakeOne': {
        const { index, round } = message;
        if (round !== this.round || !this.mayRetake() || !isIndex(index, this.shoot.photos)) return;
        if (this.retake.ask(from, index)) return this.startRetake(index);
        return this.tellEveryone();
      }
      case 'retakeNo':
        if (message.round !== this.round || !this.retake.asked || message.index !== this.retake.asked.index) return;
        if (isPaused(table)) return;
        this.retake.asked = null;
        return this.tellEveryone();
      case 'retakeDone':
        if (message.round === this.round && this.retake.has(from, this.round)) this.tellEveryone();
        return;
      default: {
        if (message.round !== this.set) return;
        const mark = this.doodles.take(from, message);
        if (mark) table.sendOthers(from, { ...mark, by: from, round: this.set, layout: this.doodles.sheet });
      }
    }
  }
  /** Only a whole set, by the two who are in it, and one photo at a time. */
  private mayRetake() {
    const { photos, people } = this.shoot,
      here = this.table.players();
    if (this.retake.isGoing || isPaused(this.table) || !photos || !this.isWhole()) return false;
    return here.length === people.length && here.every(({ id }) => people.includes(id));
  }

  private startIfReady() {
    const people = this.table.players().map((p) => p.id);
    if (people.length < 2 || !people.every((id) => this.ready.has(id))) return;
    this.set = ++this.round;
    this.picked = null;
    this.fresh = false;
    this.taken = true;
    this.retake.end();
    this.doodles.start(people, this.strip.layout);
    const { table, strip, ideas } = this;
    const photos = photosFor(strip.layout),
      pace = this.pace(ideas.on);
    ideas.deal(photos, people);
    // The scene may be changed before one of these is taken again.
    this.shoot = { ...pace, photos, scene: structuredClone(this.scene), strip, people };
    this.start(null, pace);
    // Once the last one is taken, they can both read every half.
    this.cancel?.();
    this.cancel = table.later(START_DELAY_MS + photos * pace.every, () => this.tellEveryone());
  }
  /** The same people, scene and idea as before. The rest of the set isn't touched. */
  private startRetake(index: number) {
    this.round++;
    const pace = this.pace(this.ideas.forPerson(this.shoot.people[0]!).length > 0);
    this.retake.begin(START_DELAY_MS + pace.every + RETAKE_LIMIT_MS, () => this.stopRetake());
    this.start(index, pace);
  }
  private pace(hasIdeas: boolean) {
    const { timer: count, table } = this;
    return { at: table.now() + START_DELAY_MS, every: count * 1000 + FLASH_MS + (hasIdeas ? IDEA_MS : 0), count };
  }
  /** Sends both off to take the whole set, or `only` one of it. */
  private start(only: number | null, pace: ReturnType<Photobooth['pace']>) {
    const { table, round, ideas } = this,
      { scene, strip, people } = this.shoot,
      // One photo on its own is never filmed.
      clip = only === null && this.clip;
    this.ready.clear();
    this.tellEveryone();
    for (const id of people) {
      const all = ideas.forPerson(id);
      const mine = only === null ? all : all.slice(only, only + 1);
      table.send(id, { type: 'start', round, only, ...pace, clip, scene, strip, people, ideas: mine });
    }
  }

  private tellEveryone() {
    tellEveryone(this.table, this);
  }
}
