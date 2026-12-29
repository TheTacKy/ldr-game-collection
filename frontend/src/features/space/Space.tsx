import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { TopBar } from '../../shared/ui/TopBar';
import { cameraMessage } from '../camera/CameraMessage';
import type { Camera } from '../camera/useCamera';
import { useFaceUrl } from '../avatar/useFaceUrl';
import { Walker } from '../avatar/Walker';
import { InviteButton } from '../room/InviteButton';
import { nameOf } from '../room/people';
import type { Point, Room, Spot } from '../room/room';
import type { SharedRoom } from '../room/useRoom';
import { PersonVideo } from './PersonVideo';
import { noteOn, statusLine } from './status';
import { useWalk } from './useWalk';
import { standOn } from './walk';

/** Whole seconds until `at`, on this device's clock. */
function useSecondsTo(at: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (at === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [at]);
  return at === null ? 0 : Math.max(1, Math.ceil((at - now) / 1000));
}

interface Props {
  room: Room;
  shared: SharedRoom;
  camera: Camera;
  /** Our own face, if our avatar wears it. */
  face: Blob | null;
  onLeave: () => void;
}

/** Where an evening happens between games: see each other, walk about, and stand on a game together to start it. */
export function Space({ room, shared, camera, face, onLeave }: Props) {
  const { floor } = room,
    { spots } = floor;
  const { news, places, links, me, send, toLocal, videoOf } = shared;
  const { place, walkTo } = useWalk(shared, floor);
  const people = news?.people ?? [];
  const mine = people.find((p) => p.id === me),
    other = people.find((p) => p.id !== me);
  const myFace = useFaceUrl(face),
    theirFace = useFaceUrl(other && shared.faces[other.id]);
  const soon = news?.soon ?? null;
  const seconds = useSecondsTo(soon && toLocal(soon.at));
  const starting = spots.find((s) => s.id === soon?.game);

  const across = (units: number) => `${(units / floor.width) * 100}%`,
    down = (units: number) => `${(units / floor.height) * 100}%`;
  const at = ({ x, y }: Point): CSSProperties => ({ left: across(x), top: down(y) });
  const goTo = (spot: Spot) =>
    walkTo(
      standOn(
        spot,
        Math.max(
          0,
          people.findIndex((p) => p.id === me),
        ),
      ),
    );
  const walkHere = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    walkTo({
      x: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * floor.width,
      y: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)) * floor.height,
    });
  };

  const link = other && links[other.id];
  const theirVideo = other?.here && other.camera && link !== 'failed' ? videoOf(other.id) : null;
  const theirTrack = (theirVideo?.srcObject as MediaStream | null | undefined)?.getVideoTracks()[0] ?? null;
  const theirMessage = !other
    ? 'Waiting…'
    : !other.here
      ? other.session
        ? 'Reconnecting…'
        : 'Connecting…'
      : link === 'failed'
        ? 'Can’t connect'
        : !other.camera
          ? 'Camera off'
          : 'Connecting…';
  const cameraOn = camera.state === 'ready';
  const sections = [...new Set(spots.map((s) => s.section))].map((name) => {
    const inside = spots.filter((s) => s.section === name);
    return { name, x: Math.min(...inside.map((s) => s.x)), y: Math.min(...inside.map((s) => s.y)) };
  });

  return (
    <div className="page space">
      <TopBar title={room.title} onLeave={onLeave} />
      <main className="space-main">
        <h1 className="sr-only">{room.title}</h1>
        <div className="space-top">
          <PersonVideo
            name={mine && nameOf(mine, me)}
            track={cameraOn ? camera.track : null}
            mirrored
            message={cameraMessage(camera.state)}
          >
            {!cameraOn && camera.state !== 'starting' && (
              <button type="button" className="button small" onClick={camera.start}>
                {camera.state === 'off' ? 'Turn on camera' : 'Try again'}
              </button>
            )}
          </PersonVideo>
          <PersonVideo name={other?.name} track={theirTrack} message={theirMessage} />
          <div className="space-side">
            <p className="space-status" role="status">
              {starting ? `${starting.name} starts in ${seconds}` : statusLine(people, me, spots)}
            </p>
            <p className="hint">Click a game or use the arrow keys to walk. Stand on a game together to start it.</p>
            {news && !other && <InviteButton code={room.seat.code} />}
            {room.host && other && (
              <ConfirmButton
                label={`Remove ${other.name}`}
                confirm="Remove from the room?"
                onConfirm={() => send({ type: 'remove', id: other.id })}
              />
            )}
          </div>
        </div>
        <div
          className="floor"
          style={{ '--floor-width': floor.width, '--floor-height': floor.height } as CSSProperties}
          onClick={walkHere}
        >
          {sections.map(({ name, x, y }) => (
            <h2 key={name} className="section-name" style={at({ x, y })}>
              {name}
            </h2>
          ))}
          {spots.map((spot) => {
            const note = noteOn(spot, people);
            return (
              <button
                type="button"
                key={spot.id}
                className="spot"
                data-built={spot.built || undefined}
                data-starting={spot === starting || undefined}
                style={{ ...at(spot), width: across(spot.w), height: down(spot.h) }}
                onClick={(e) => {
                  e.stopPropagation(); // Not also a click on the floor.
                  goTo(spot);
                }}
              >
                <span className="spot-name">{spot.name}</span>
                {note && <span className="spot-note">{note}</span>}
              </button>
            );
          })}
          {people.map((person) => {
            const where = person.id === me ? place : places[person.id];
            return (
              where && (
                <Walker
                  key={person.id}
                  name={nameOf(person, me)}
                  avatar={person.avatar}
                  face={person.id === me ? myFace : theirFace}
                  place={where}
                  style={at(where)}
                  other={person.id !== me}
                  away={!person.here}
                />
              )
            );
          })}
        </div>
      </main>
    </div>
  );
}
