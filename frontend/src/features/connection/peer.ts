import { RemoteSound } from './remoteSound';
import { PhotoChannel, type SentPhoto } from './photoChannel';

/** Enough for the preview. Photos are sent separately, at full quality. */
const MAX_BITRATE = 1_500_000;
const SHRINK = 1.5;

/** `linked` is connected, but without a picture from them. */
export type LinkState = 'connecting' | 'linked' | 'connected' | 'failed';
export interface Signal {
  key: string;
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
interface Options {
  /** Changes whenever either person reconnects, so messages for an old link are ignored. */
  key: string;
  /** Exactly one of the two people makes the offer. */
  offers: boolean;
  camera: MediaStreamTrack | null;
  mic: MediaStreamTrack | null;
  ice: RTCIceServer[];
  signal: (data: Signal) => void;
  onChange: () => void;
  /** Photos can be sent from now on. */
  onOpen: () => void;
  onPhoto: (photo: SentPhoto) => void;
}

/** The direct link to one other person: their live video and sound, and photos both ways. */
export class Peer {
  readonly key: string;
  readonly video = document.createElement('video');
  private pc: RTCPeerConnection;
  /** Whether the browser is holding their voice back until this page is clicked. */
  soundBlocked = false;
  private sound = new RemoteSound((blocked) => {
    this.soundBlocked = blocked;
    this.options.onChange();
  });
  private sender: RTCRtpSender | null = null;
  private voice: RTCRtpSender | null = null;
  private channel: PhotoChannel | null = null;
  private camera: MediaStreamTrack | null;
  private mic: MediaStreamTrack | null;
  private early: RTCIceCandidateInit[] = [];
  private failed = false;
  private work: Promise<unknown> = Promise.resolve();

  constructor(private options: Options) {
    const { video } = this;
    const pc = (this.pc = new RTCPeerConnection({ iceServers: options.ice }));
    this.key = options.key;
    this.camera = options.camera;
    this.mic = options.mic;
    Object.assign(video, {
      muted: true,
      playsInline: true,
      autoplay: true,
      className: 'camera',
      onloadeddata: options.onChange,
    });
    video.setAttribute('aria-hidden', 'true');
    document.body.append(video); // Safari doesn't play a video that isn't on the page.

    pc.ontrack = ({ track }) => {
      if (track.kind === 'audio') return this.sound.play(track);
      video.srcObject = new MediaStream([track]);
      void video.play().catch(() => undefined);
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.signal({ candidate: candidate.toJSON() });
    };
    pc.ondatachannel = ({ channel }) => this.useChannel(channel);
    pc.onconnectionstatechange = () => this.connectionChanged();
    if (options.offers) {
      this.useChannel(pc.createDataChannel('photos'));
      this.sender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;
      this.voice = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
      this.setCamera(this.camera);
      this.setMic(this.mic);
      this.offer();
    }
  }

  get state(): LinkState {
    if (this.pc.connectionState === 'connected' && this.channel?.isOpen)
      return this.hasPicture ? 'connected' : 'linked';
    return this.failed ? 'failed' : 'connecting';
  }
  get hasPicture() {
    return this.video.videoWidth > 0;
  }

  setCamera(track: MediaStreamTrack | null) {
    this.camera = track;
    const sender = this.sender;
    if (!sender) return;
    // The camera can be switched on after the connection has already connected.
    sender.replaceTrack(track).then(
      () => {
        if (track && this.sender === sender && this.camera === track) this.limitVideo();
      },
      () => undefined,
    );
  }
  setMic(track: MediaStreamTrack | null) {
    this.mic = track;
    this.voice?.replaceTrack(track).catch(() => undefined);
  }
  sendPhoto(photo: SentPhoto) {
    if (this.channel?.isOpen) this.channel.send(photo);
  }
  /** Handles messages strictly one after another. */
  receive(signal: Signal) {
    this.run(() => this.handle(signal));
  }

  close() {
    this.pc.onconnectionstatechange = null;
    this.pc.close();
    this.video.remove();
    this.sound.stop();
  }

  private run(step: () => Promise<void>) {
    this.work = this.work.then(step).catch(() => undefined);
  }
  private signal(data: Omit<Signal, 'key'>) {
    this.options.signal({ key: this.key, ...data });
  }
  private useChannel(channel: RTCDataChannel) {
    this.channel = new PhotoChannel(channel, this.options.onPhoto, () => {
      this.options.onOpen();
      this.options.onChange();
    });
  }

  private offer(iceRestart = false) {
    this.run(async () => {
      await this.pc.setLocalDescription(await this.pc.createOffer({ iceRestart }));
      this.signal({ description: this.pc.localDescription!.toJSON() });
    });
  }

  private async handle({ description, candidate }: Signal) {
    const { pc } = this;
    if (candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(candidate);
      else this.early.push(candidate);
      return;
    }
    if (!description) return;
    await pc.setRemoteDescription(description);
    if (description.type === 'offer') {
      for (const seat of pc.getTransceivers()) {
        seat.direction = 'sendrecv';
        if (seat.receiver.track.kind === 'audio') this.voice = seat.sender;
        else this.sender = seat.sender;
      }
      this.setCamera(this.camera);
      this.setMic(this.mic);
      await pc.setLocalDescription();
      this.signal({ description: pc.localDescription!.toJSON() });
    }
    for (const waiting of this.early.splice(0)) await pc.addIceCandidate(waiting);
  }

  private connectionChanged() {
    const state = this.pc.connectionState;
    if (state === 'connected') {
      this.failed = false;
      this.limitVideo();
    }
    if (state === 'failed') {
      this.failed = true;
      if (this.options.offers) this.offer(true);
    }
    this.options.onChange();
  }
  private limitVideo() {
    const settings = this.sender?.getParameters();
    if (!settings?.encodings?.length) return;
    for (const encoding of settings.encodings)
      Object.assign(encoding, { maxBitrate: MAX_BITRATE, scaleResolutionDownBy: SHRINK });
    this.sender!.setParameters(settings).catch(() => undefined);
  }
}
