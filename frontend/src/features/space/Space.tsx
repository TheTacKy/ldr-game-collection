import type { CSSProperties, MouseEvent } from 'react';
import { useSoundOn, useTick } from '../../shared/lib/sounds';
import { TopBar } from '../../shared/ui/TopBar';
import type { Camera } from '../camera/useCamera';
import { useFaceUrl } from '../avatar/useFaceUrl';
import { Walker } from '../avatar/Walker';
import { ReactionBar } from '../reactions/ReactionBar';
import { InviteButton } from '../room/InviteButton';
import { nameOf } from '../room/people';
import { PersonTile } from '../room/PersonTile';
import type { Point, Room, Spot } from '../room/room';
import type { SharedRoom } from '../room/useRoom';
import { useSecondsTo } from '../room/useSecondsTo';
import { Countdown } from './Countdown';
import { HowToDialog } from './HowToDialog';
import { NoteDialog } from './NoteDialog';
import { noteOn, statusLine, waitingLine } from './status';
import { inside, toFloor } from './margins';
import { useHowTo } from './useHowTo';
import { useMargins } from './useMargins';
import { useWalk } from './useWalk';
import { PLATFORM, standOn } from './walk';

interface Props {
  room: Room;
  shared: SharedRoom;
  camera: Camera;
  /** Our own face, if our avatar wears it. */
  face: Blob | null;
  /** The last game ended because the other person left. */
  endedAlone: boolean;
  /** A game that has started, until its page is here. */
  opening?: string;
  onLeave: () => void;
}

/** Pressing these does something else already. */
const CONTROLS = 'button, a, input, label, select, textarea, dialog, [role="dialog"], .toast, .reaction-bar';

/** Where an evening happens between games: see each other, walk about, and stand on a game together to start it. */
export function Space({ room, shared, camera, face, endedAlone, opening, onLeave }: Props) {
  const { floor } = room,
    { spots } = floor;
  const { news, places, me, send, toLocal } = shared;
  const people = news?.people ?? [];
  const { pageRef, floorRef, around } = useMargins(floor, people.length);
  const { here, path, walkTo, subscribe } = useWalk(shared, floor, around.margins);
  const other = people.find((p) => p.id !== me);
  const myFace = useFaceUrl(face),
    theirFace = useFaceUrl(other && shared.faces[other.id]);
  const soon = news?.soon ?? null;
  // Never more than 3, though the two clocks only nearly agree.
  const seconds = Math.min(3, useSecondsTo(soon && toLocal(soon.at)));
  const starting = spots.find((s) => s.id === (opening ?? soon?.game));
  const howTo = useHowTo({ ready: !!news, note: !!news?.notes.length, counting: !!starting });
  useSoundOn(other?.here ? 'join' : null, news && !!other?.here);
  useTick(starting ? (opening ? 1 : seconds) : 0);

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
    if ((e.target as Element).closest(CONTROLS) || getSelection()?.toString()) return;
    const box = floorRef.current!.getBoundingClientRect();
    const at = {
      x: ((e.clientX - box.left) / box.width) * floor.width,
      y: ((e.clientY - box.top) / box.height) * floor.height,
    };
    walkTo(toFloor(inside(at, floor, around.margins), floor, around.margins));
  };

  const sections = [...new Set(spots.map((s) => s.section))].map((name) => {
    const inside = spots.filter((s) => s.section === name);
    return { name, x: Math.min(...inside.map((s) => s.x)), y: Math.min(...inside.map((s) => s.y)) };
  });

  return (
    <div ref={pageRef} className="page space" onClick={walkHere}>
      <TopBar mediaOnVideo title={room.title} onLeave={onLeave} />
      <main className="space-main">
        <h1 className="sr-only">{room.title}</h1>
        <div className="space-top">
          <PersonTile shared={shared} camera={camera} who="me" controls />
          <PersonTile shared={shared} camera={camera} who="other" />
          <div className="space-side">
            <p className="space-status" role="status">
              {statusLine(people, me, spots) ||
                (endedAlone && !other ? 'The other person left, so the game has ended.' : '')}
            </p>
            <p className="sr-only" role="status">
              {waitingLine(people, me, spots)}
            </p>
            <div className="space-actions">
              {news && !other && <InviteButton code={room.seat.code} />}
              <button type="button" className="button" onClick={howTo.show}>
                How to play
              </button>
            </div>
            {other && <ReactionBar shared={shared} />}
          </div>
        </div>
        <div
          ref={floorRef}
          className="floor"
          style={{ '--floor-width': floor.width, '--floor-height': floor.height } as CSSProperties}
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
                data-starting={spot === starting || undefined}
                style={{ ...at(spot), width: across(spot.w), height: down(spot.h) }}
                onClick={() => goTo(spot)}
              >
                <span className="spot-name">{spot.name}</span>
                {note && <span className="spot-note">{note}</span>}
              </button>
            );
          })}
          {/* One for each of you, where pressing a game takes you. */}
          {spots.flatMap((spot) =>
            [0, 1].map((i) => (
              <span
                key={`${spot.id}-${i}`}
                className="stand"
                style={{ ...at(standOn(spot, i)), width: across(PLATFORM.w), height: down(PLATFORM.h) }}
                aria-hidden="true"
              />
            )),
          )}
          {people.map((person) => {
            const mine = person.id === me,
              place = places[person.id];
            return (
              <Walker
                key={person.id}
                name={nameOf(person, me)}
                look={person.look}
                face={mine ? myFace : theirFace}
                start={person.place}
                where={() => (mine ? here() : place) ?? person.place}
                subscribe={mine ? subscribe : undefined}
                path={mine ? path : (place?.path ?? null)}
                floor={floor}
                around={around}
                other={!mine}
                away={!person.here}
              />
            );
          })}
        </div>
      </main>
      <Countdown game={starting?.name} seconds={opening ? 1 : seconds} opening={!!opening} />
      {howTo.open && <HowToDialog onClose={howTo.close} />}
      {!!news?.notes.length && (
        <NoteDialog notes={news.notes} lost={shared.lost} onClose={() => send({ type: 'opened' })} />
      )}
    </div>
  );
}
