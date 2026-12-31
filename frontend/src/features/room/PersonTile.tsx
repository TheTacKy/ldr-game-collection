import { cameraMessage } from '../camera/CameraMessage';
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
}

/** One person's live picture, or why there isn't one. */
export function PersonTile({ shared, camera, who }: Props) {
  const { news, me, links, videoOf } = shared;
  const person = news?.people.find((p) => (p.id === me) === (who === 'me'));
  const reactions = person && <ReactionLayer shared={shared} from={person.id} />;
  if (who === 'me')
    return (
      <PersonVideo
        name={person && nameOf(person, me)}
        muted={person && !person.mic}
        track={camera.state === 'ready' ? camera.track : null}
        mirrored
        message={cameraMessage(camera.state)}
      >
        {reactions}
      </PersonVideo>
    );
  const link = person && links[person.id];
  const video = person?.here && person.camera && link === 'connected' ? videoOf(person.id) : null;
  const track = (video?.srcObject as MediaStream | null | undefined)?.getVideoTracks()[0] ?? null;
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
