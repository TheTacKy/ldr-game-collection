import { tellEveryone, type Game, type Table } from '../game.js';
import { Ideas } from './ideas.js';
import { isFrame, photosFor, readLine, readPicks, readSceneChange, readStrip } from './input.js';
import type { Scene, StripChoice } from './input.js';

/** Time for every screen to slide to the photo page before the first countdown. */
export const START_DELAY_MS = 2000;
/** From one photo to the next: a count of three, then a moment to see the flash. */
export const EVERY_MS = 4200;
/** A second more when there's an idea to read, and to get into position for. */
export const WITH_IDEAS_MS = EVERY_MS + 1000;
/** More rounds than anybody takes in one visit, so no two visits share a round number. */
const ROUNDS_PER_VISIT = 1000;

/** Two people pose in one scene, are photographed at the same moment, and pick the best together. */
export class Photobooth implements Game {
  private ready = new Set<string>();
  private strip: StripChoice = { layout: '1x4', title: true, date: true };
  private scene: Scene = { background: 'original', room: null, places: {} };
  /** What's on the strip from this round, once somebody has picked. */
  private picked: ReturnType<typeof readPicks> = null;
  /** Goes up by one each time everybody is ready and photos start. */
  private round: number;
  /** Until the host has chosen a strip. */
  private fresh = true;
  /** Whether either of them may have photos to lose. */
  private taken = false;
  private ideas: Ideas;
  /** When this round's photos are taken. */
  private shoot = { at: 0, every: EVERY_MS, photos: 0 };
  private cancel: (() => void) | null = null;
  /** The strip's colour, and their own words on it. */
  private frame = 'white';
  private line = '';
  /** Who wrote that, so that nobody's typing is replaced by an older version of itself. */
  private lineBy: string | null = null;

  constructor(private table: Table) {
    this.ideas = new Ideas(table);
    this.round = table.visit * ROUNDS_PER_VISIT;
  }

  stateFor(id: string) {
    const { strip, scene, round, picked, fresh, taken, frame, line, lineBy, ideas } = this;
    return {
      type: 'booth',
      strip,
      scene,
      round,
      picked,
      ready: [...this.ready],
      fresh,
      taken,
      frame,
      line,
      lineBy,
      prompts: ideas.on,
      choice: ideas.choice.stateFor(id),
      // The secrets here: the other's cue is only sent once that photo has been taken.
      halves: ideas.halves(this.photosTaken()),
    };
  }
  private photosTaken() {
    const { at, every, photos } = this.shoot;
    return Math.min(photos, Math.max(0, Math.floor((this.table.now() - at) / every)));
  }

  playerChanged(id: string, how: 'back' | 'away' | 'left') {
    this.ready.delete(id);
    if (how === 'left') delete this.scene.places[id];
    // Nobody poses alone. Once all the photos are taken, the website keeps them.
    else if (this.taken) {
      this.stopped();
      this.table.sendAll({ type: 'stop', round: this.round });
    }
    this.tellEveryone();
  }
  /** The photos that were left won't be taken, so what they were about stays secret. */
  private stopped() {
    if (this.photosTaken() < this.shoot.photos) this.ideas.forget();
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
        // Nor may anybody be ready for ideas they haven't seen.
        else if (message.picked === this.ideas.choice.picked && message.prompts === this.ideas.on) this.ready.add(from);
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
      case 'frame':
        if (!isFrame(message.frame)) return;
        this.frame = message.frame;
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
        this.stopped();
        return table.sendOthers(from, { type: 'stop', round: this.round });
      case 'picks': {
        const picked = readPicks(message);
        if (!picked || message.round !== this.round) return;
        this.picked = picked;
        // Also back to the sender: when two people pick at once, both end on the same one.
        return table.sendAll({ type: 'picks', from, round: this.round, ...picked });
      }
    }
  }

  private startIfReady() {
    const people = this.table.players().map((p) => p.id);
    if (people.length < 2 || !people.every((id) => this.ready.has(id))) return;
    this.round++;
    this.picked = null;
    this.fresh = false;
    this.taken = true;
    this.ready.clear();
    const { table, strip, scene, round, ideas } = this;
    const photos = photosFor(strip.layout);
    ideas.deal(photos, people);
    const every = ideas.on ? WITH_IDEAS_MS : EVERY_MS,
      at = table.now() + START_DELAY_MS;
    this.shoot = { at, every, photos };
    this.tellEveryone();
    for (const id of people)
      table.send(id, { type: 'start', round, at, every, scene, strip, people, ideas: ideas.forPerson(id) });
    // Once the last one is taken, they can both read every half.
    this.cancel?.();
    this.cancel = table.later(START_DELAY_MS + photos * every, () => this.tellEveryone());
  }

  private tellEveryone() {
    tellEveryone(this.table, this);
  }
}
