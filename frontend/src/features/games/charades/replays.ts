import { smallCopy, type Copy } from './smallCopy';

/** The longest a clip can be. */
export const CLIP_MS = 30_000;
export const MAX_CLIPS = 20;
/** Anything smaller is only the beginning of a file, which can't be played. One picture takes more. */
const LEAST_BYTES = 1000;
/** Every so often a second recording starts. A little under half a clip, so that two of these still fit in one. */
const STEP_MS = CLIP_MS / 2 - 50;
/** How long a full recording is still the best one: clocks run out at 30, 60 and 90 seconds, or just after. */
const HOLD_MS = 1000;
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
  /** When it was full, and stopped. */
  full?: number;
  /** Called with the end of the recording, once somebody wants it. */
  onEnd?: () => void;
}

export const canRecord = () => typeof MediaRecorder !== 'undefined';
export const extensionOf = (type: string) => (type.startsWith('video/mp4') ? 'mp4' : 'webm');

/** Records the acting, and holds the clips in this page's memory and nowhere else until `clear`. */
export class Replays {
  /** What's recording now. A recording can't lose its beginning, so a second one starts halfway through the first. */
  private takes: Take[] = [];
  /** The latest full recording, in case the prompt ends right after it. */
  private held: Take | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private track: MediaStreamTrack | null = null;
  private at: Moment = { turn: -1, done: 0 };
  /** Recordings that are being finished, by prompt. Anything no longer in here is thrown away when it arrives. */
  private awaited = new Map<number, Take>();
  private clips = new Map<number, Clip>();

  /** What the recorders are fed, made from `track`. */
  private copy: Copy | null = null;

  constructor(
    private onChange: (clips: readonly Clip[]) => void,
    private copyOf: (track: MediaStreamTrack) => Copy = smallCopy,
  ) {}

  /** Follows the game while replays are `on`, and otherwise stops and lets go of everything. */
  update(on: boolean, track: MediaStreamTrack | null, moment: Moment) {
    this.follow(on ? track : null, moment);
    if (!on) this.clear();
  }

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
      // By their number, as a timer can be a little early by the clock.
      const [full] = this.takes.splice(0, this.takes.length - 1);
      if (this.held) discard(this.held);
      this.held = full ?? null;
      if (full) {
        full.full = Date.now();
        stop(full);
      }
      this.record(track);
    }, STEP_MS);
  }

  /** Stops recording and lets go of every clip. */
  clear() {
    this.halt().forEach(discard);
    this.letGo();
    this.awaited.forEach(discard);
    this.awaited.clear();
    if (!this.clips.size) return;
    this.clips.forEach(({ url }) => URL.revokeObjectURL(url));
    this.clips.clear();
    this.tell();
  }

  private record(track: MediaStreamTrack) {
    try {
      this.copy ??= this.copyOf(track);
      const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      // Only the picture goes in, so there is never any sound.
      const recorder = new MediaRecorder(new MediaStream([this.copy.track]), {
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

  /** Stops recording, and returns what there is, with the longest first. */
  private halt() {
    const takes = [...(this.held ? [this.held] : []), ...this.takes];
    clearInterval(this.timer);
    this.takes = [];
    this.held = null;
    this.track = null;
    return takes;
  }

  /** Once the recorders have stopped, as they'd lose their end without it. */
  private letGo() {
    this.copy?.stop();
    this.copy = null;
  }

  /** Makes a clip of what was being recorded. */
  private finish() {
    const { done: index } = this.at,
      now = Date.now();
    const takes = this.halt(),
      // A timer that ran late may have left one too long.
      take = takes.find(({ since, full = now }) => full - since <= CLIP_MS && now - full <= HOLD_MS);
    takes.filter((t) => t !== take).forEach(discard);
    if (take && !take.ended) stop(take);
    this.letGo();
    if (!take) return;
    this.awaited.set(index, take);
    take.onEnd = () => {
      if (this.awaited.get(index) !== take) return;
      this.awaited.delete(index);
      this.keep(index, new Blob(take.chunks, { type: take.recorder.mimeType }));
    };
    if (take.ended) take.onEnd();
  }

  private keep(index: number, blob: Blob) {
    if (blob.size < LEAST_BYTES) return;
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
