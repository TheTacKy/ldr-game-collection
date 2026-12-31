import { Peer, type LinkState, type Signal } from './peer';
import type { SentPhoto } from './photoChannel';
import { FACE_ROUND } from './photoInbox';
import type { Person } from '../room/room';

interface Events {
  signal: (to: string, data: Signal) => void;
  onChange: () => void;
  onPhoto: (from: string, photo: SentPhoto) => void;
}

/** Direct links to everybody else in the room. */
export class Peers {
  private peers = new Map<string, Peer>();
  private camera: MediaStreamTrack | null = null;
  private mic: MediaStreamTrack | null = null;
  /** This round's own photos and who is in them, to send again when a link had to be made anew. */
  private outbox: { to: readonly string[]; photos: SentPhoto[] } = { to: [], photos: [] };
  /** Our avatar's head, for everybody we meet. */
  private face: Blob | null = null;
  constructor(
    private me: string,
    private ice: RTCIceServer[],
    private events: Events,
  ) {}

  /** Makes links to new people, and drops those of people who left or reconnected. */
  sync(people: readonly Person[]) {
    const mine = people.find((p) => p.id === this.me);
    if (!mine) return;
    for (const id of [...this.peers.keys()]) if (!people.some((p) => p.id === id)) this.drop(id);
    for (const { id, session, here } of people) {
      if (id === this.me || !here) continue;
      const offers = this.me < id;
      const key = offers ? `${mine.session}-${session}` : `${session}-${mine.session}`;
      if (this.peers.get(id)?.key === key) continue;
      this.drop(id);
      const peer: Peer = new Peer({
        key,
        offers,
        camera: this.camera,
        mic: this.mic,
        ice: this.ice,
        signal: (data) => this.events.signal(id, data),
        onChange: this.events.onChange,
        onOpen: () => {
          this.showFace(peer);
          if (this.outbox.to.includes(id)) this.outbox.photos.forEach((photo) => peer.sendPhoto(photo));
        },
        onPhoto: (photo) => this.events.onPhoto(id, photo),
      });
      this.peers.set(id, peer);
    }
    this.events.onChange();
  }

  receive(from: string, data: unknown) {
    const signal = data as Signal | null,
      peer = this.peers.get(from);
    if (signal && peer?.key === signal.key) peer.receive(signal);
  }
  setCamera(track: MediaStreamTrack | null) {
    this.camera = track;
    this.peers.forEach((peer) => peer.setCamera(track));
  }
  setMic(track: MediaStreamTrack | null) {
    this.mic = track;
    this.peers.forEach((peer) => peer.setMic(track));
  }
  setFace(face: Blob | null) {
    this.face = face;
    this.peers.forEach((peer) => this.showFace(peer));
  }
  startRound(people: readonly string[]) {
    this.outbox = { to: people, photos: [] };
  }
  sendPhoto(photo: SentPhoto) {
    this.outbox.photos.push(photo);
    this.outbox.to.forEach((id) => this.peers.get(id)?.sendPhoto(photo));
  }
  videoOf(id: string) {
    const peer = this.peers.get(id);
    return peer?.hasPicture ? peer.video : null;
  }
  states(): Record<string, LinkState> {
    return Object.fromEntries([...this.peers].map(([id, peer]) => [id, peer.state]));
  }
  get soundBlocked() {
    return [...this.peers.values()].some((peer) => peer.soundBlocked);
  }
  close() {
    for (const id of [...this.peers.keys()]) this.drop(id);
  }

  private showFace(peer: Peer) {
    if (this.face) peer.sendPhoto({ round: FACE_ROUND, index: 0, blob: this.face });
  }
  private drop(id: string) {
    this.peers.get(id)?.close();
    this.peers.delete(id);
  }
}
