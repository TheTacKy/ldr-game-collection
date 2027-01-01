import { cameraMessage } from '../camera/CameraMessage';
import { MediaButtons } from '../camera/MediaControls';
import type { Camera } from '../camera/useCamera';
import { ReactionLayer } from '../reactions/ReactionLayer';
import { PersonVideo } from './PersonVideo';
import { nameOf } from './people';
import type { SharedRoom } from './useRoom';

interface Props {
  shared: SharedRoom;
  camera: Camera;
  /** Whose picture. The other one says it's waiting while nobody is there. */
  who: 'me' | 'other';
  /** On your own: has the mic and camera buttons, which then say whether the mic is off. */
  controls?: boolean;
}

const otherIn = ({ news, me }: SharedRoom) => news?.people.find((p) => p.id !== me);

/** The picture that is shown of this person right now, if there is one. */
export function pictureOf({ shared, camera, who }: Props): MediaStreamTrack | null {
  if (who === 'me') return camera.state === 'ready' ? camera.track : null;
  const person = otherIn(shared);
  const seen = person?.here && person.camera && shared.links[person.id] === 'connected';
  const stream = seen ? (shared.videoOf(person.id)?.srcObject as MediaStream | null | undefined) : null;
  return stream?.getVideoTracks()[0] ?? null;
}

/** One person's live picture, or why there isn't one. */
export function PersonTile(props: Props) {
  const { shared, camera, who, controls } = props;
  const { news, me, links } = shared;
  const track = pictureOf(props);
  const person = who === 'me' ? news?.people.find((p) => p.id === me) : otherIn(shared);
  const reactions = person && <ReactionLayer shared={shared} from={person.id} />;
  if (who === 'me')
    return (
      <PersonVideo
        name={person && nameOf(person, me)}
        muted={person && !person.mic && !controls}
        track={track}
        mirrored
        message={cameraMessage(camera.state)}
      >
        {reactions}
        {controls && <MediaButtons />}
      </PersonVideo>
    );
  const link = person && links[person.id];
  const message = !person
    ? 'Waiting…'
    : !person.here
      ? person.session
        ? 'Reconnecting…'
        : 'Connecting…'
      : link === 'failed'
        ? 'Can’t connect'
        : !person.camera && link !== 'connecting'
          ? 'Camera off'
          : 'Connecting…';
  return (
    <PersonVideo name={person?.name} muted={person && !person.mic} track={track} message={message}>
      {reactions}
    </PersonVideo>
  );
}
