/** The longest a clip can be. */
export const CLIP_MS = 30_000;
export const MAX_CLIPS = 20;
const TYPES = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
/** Plenty for a small picture, and twenty clips still fit in memory. */
const BITS_PER_SECOND = 1_000_000;

export interface Clip {
  /** Which prompt it is of, counting from the first of the game. */
  index: number;
  blob: Blob;
  url: string;
}
/** Where the game is: `turn` goes up with every new prompt, and `done` with every finished one. */
interface Moment {
  turn: number;
  done: number;
}
interface Take {
  recorder: MediaRecorder;
  since: number;
  chunks: Blob[];
  ended: boolean;
  /** Called with the end of the recording, once somebody wants it. */
  onEnd?: () => void;
}

export const canRecord = () => typeof MediaRecorder !== 'undefined';
export const extensionOf = (type: string) => (type.startsWith('video/mp4') ? 'mp4' : 'webm');

/** Records the acting, and holds the clips in this page's memory and nowhere else until `clear`. */
export class Replays {
  /** What's recording now. A recording can't lose its beginning, so a second one starts halfway through the first. */
  private takes: Take[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  private track: MediaStreamTrack | null = null;
  private at: Moment = { turn: -1, done: 0 };
  /** Recordings that are being finished, by prompt. Anything no longer in here is thrown away when it arrives. */
  private awaited = new Map<number, Take>();
  private clips = new Map<number, Clip>();

  constructor(private onChange: (clips: readonly Clip[]) => void) {}

  /** Records this picture, or nothing. Call it whenever the picture or the game changes. */
  follow(track: MediaStreamTrack | null, { turn, done }: Moment) {
    const { at } = this,
      moved = turn !== at.turn || done !== at.done;
    if (track === this.track && !moved) return;
    this.finish();
    // Another game has started, or this prompt was swapped for another.
    if (done < at.done) this.clear();
    else if (moved && done === at.done) this.forget(done);
    this.at = { turn, done };
    this.track = track;
    if (!track) return;
    this.record(track);
    this.timer = setInterval(() => {
      const now = Date.now();
      this.takes.filter((t) => now - t.since >= CLIP_MS).forEach(discard);
      this.takes = this.takes.filter((t) => now - t.since < CLIP_MS);
      this.record(track);
    }, CLIP_MS / 2);
  }

  /** Stops recording and lets go of every clip. */
  clear() {
    this.halt().forEach(discard);
    this.awaited.forEach(discard);
    this.awaited.clear();
    if (!this.clips.size) return;
    this.clips.forEach(({ url }) => URL.revokeObjectURL(url));
    this.clips.clear();
    this.tell();
  }

  private record(track: MediaStreamTrack) {
    try {
      const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      // Only the picture goes in, so there is never any sound.
      const recorder = new MediaRecorder(new MediaStream([track]), {
        mimeType,
        videoBitsPerSecond: BITS_PER_SECOND,
      });
      const take: Take = { recorder, since: Date.now(), chunks: [], ended: false };
      recorder.ondataavailable = ({ data }) => void (data.size && take.chunks.push(data));
      recorder.onstop = () => {
        take.ended = true;
        take.onEnd?.();
      };
      recorder.start();
      this.takes.push(take);
    } catch {
      /* The game goes on without this clip. */
    }
  }

  /** Stops recording, and returns what was going. */
  private halt() {
    const { takes } = this;
    clearInterval(this.timer);
    this.takes = [];
    this.track = null;
    return takes;
  }

  /** Makes a clip of what was being recorded. */
  private finish() {
    const { done: index } = this.at,
      now = Date.now();
    const takes = this.halt(),
      // The first is the longest. A timer that ran late may have left it too long.
      take = takes.find((t) => now - t.since <= CLIP_MS);
    takes.filter((t) => t !== take).forEach(discard);
    if (!take) return;
    this.awaited.set(index, take);
    take.onEnd = () => {
      if (this.awaited.get(index) !== take) return;
      this.awaited.delete(index);
      this.keep(index, new Blob(take.chunks, { type: take.recorder.mimeType }));
    };
    if (take.ended) take.onEnd();
    else stop(take);
  }

  private keep(index: number, blob: Blob) {
    if (!blob.size) return;
    this.drop(index);
    this.clips.set(index, { index, blob, url: URL.createObjectURL(blob) });
    while (this.clips.size > MAX_CLIPS) this.drop(this.clips.keys().next().value!);
    this.tell();
  }
  private forget(index: number) {
    const take = this.awaited.get(index);
    if (take) discard(take);
    this.awaited.delete(index);
    if (this.drop(index)) this.tell();
  }
  private drop(index: number) {
    const clip = this.clips.get(index);
    if (clip) URL.revokeObjectURL(clip.url);
    return this.clips.delete(index);
  }
  private tell() {
    this.onChange([...this.clips.values()]);
  }
}

function stop({ recorder }: Take) {
  // It stops by itself when the camera is turned off.
  if (recorder.state !== 'inactive') recorder.stop();
}
/** Stops it without hearing what it recorded. */
function discard(take: Take) {
  take.recorder.ondataavailable = take.recorder.onstop = null;
  take.chunks = [];
  take.onEnd = undefined;
  stop(take);
}
