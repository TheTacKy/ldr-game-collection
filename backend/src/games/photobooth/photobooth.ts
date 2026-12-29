import type { Game, Table } from '../game.js';
import { POSES } from './poses.js';
import { readPicks, readSceneChange, readStrip, type Scene, type StripChoice } from './input.js';

/** Time for every screen to slide to the photo page before the first countdown. */
export const START_DELAY_MS = 2000;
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
  /** The last idea somebody asked for. */
  private pose: string | null = null;

  constructor(private table: Table) {
    this.round = table.visit * ROUNDS_PER_VISIT;
  }

  /** The same for both: nothing here is a secret. */
  stateFor(_id: string) {
    return this.state();
  }
  private state() {
    const { strip, scene, round, picked, fresh, taken, pose } = this;
    return { type: 'booth', strip, scene, round, picked, ready: [...this.ready], fresh, taken, pose };
  }

  playerChanged(id: string, how: 'back' | 'away' | 'left') {
    this.ready.delete(id);
    if (how === 'left') delete this.scene.places[id];
    // Nobody poses alone. Once all the photos are taken, the website keeps them.
    else if (this.taken) this.table.sendAll({ type: 'stop', round: this.round });
    this.tellEveryone();
  }

  receive(from: string, message: Record<string, unknown>) {
    const { table } = this;
    const player = table.players().find((p) => p.id === from);
    if (!player) return;
    switch (message.type) {
      case 'ready':
        // A late "ready" from the round that just started must not count towards the next one.
        if (message.round !== this.round) return;
        if (message.ready === true) this.ready.add(from);
        else this.ready.delete(from);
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
      case 'inspire':
        this.pose = POSES[table.draw('poses', POSES.length)]!;
        return this.tellEveryone();
      case 'stop':
        if (message.round === this.round) table.sendOthers(from, { type: 'stop', round: this.round });
        return;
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
    this.tellEveryone();
    this.table.sendAll({
      type: 'start',
      round: this.round,
      at: this.table.now() + START_DELAY_MS,
      scene: this.scene,
      strip: this.strip,
      people,
    });
  }

  private tellEveryone() {
    this.table.sendAll(this.state());
  }
}
