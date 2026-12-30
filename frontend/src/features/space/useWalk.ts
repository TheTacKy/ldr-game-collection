import { useCallback, useEffect, useRef, useState } from 'react';
import type { Path } from '../room/places';
import type { Floor, Point } from '../room/room';
import type { SharedRoom } from '../room/useRoom';
import { useLatest } from '../../shared/lib/useLatest';
import { HeldKeys } from './heldKeys';
import { stepBy, stepToward } from './walk';

const SEND_EVERY_MS = 50;
/** After a pause, such as the tab being hidden, walk on from here instead of leaping ahead. */
const LONGEST_STEP_MS = 100;

interface Walk {
  place: Point | null;
  target: Point | null;
  /** The walk to a clicked place, visible to both people. */
  path: Path | null;
  moving: boolean;
}
const step = ({ place, path, moving }: Walk) => ({
  type: 'walk',
  ...place,
  still: !moving,
  ...(moving && path && { to: path.to }),
});

/**
 * Your own avatar. It moves at once here, and the other person hears about it. Its place changes with every picture
 * drawn, so it isn't state: whoever draws it asks `here` instead.
 */
export function useWalk({ news, me, send, connection }: SharedRoom, floor: Floor) {
  const [path, setPath] = useState<Path | null>(null);
  const walk = useRef<Walk>({ place: null, target: null, path: null, moving: false });
  const floorRef = useLatest(floor);

  // The server says where you start: at the entrance, where you were before a reload, or beside the last game.
  const start = news?.people.find((p) => p.id === me)?.place;
  useEffect(() => {
    if (!start || walk.current.place) return;
    walk.current.place = start;
  }, [start]);

  // Steps taken while the connection was lost never arrived.
  useEffect(() => {
    if (walk.current.place) send(step(walk.current));
  }, [connection, send]);

  const lead = useCallback((path: Path | null) => {
    if (walk.current.path !== path) setPath((walk.current.path = path));
  }, []);

  useEffect(() => {
    const keys = new HeldKeys(window);
    let frame = 0,
      last = performance.now(),
      sent = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = Math.min(Math.max(0, now - last), LONGEST_STEP_MS),
        mine = walk.current,
        from = mine.place;
      last = now;
      if (!from) return;
      if (keys.down.size) {
        mine.target = null;
        lead(null);
      }
      const to = keys.down.size
        ? stepBy(from, keys.down, ms, floorRef.current)
        : mine.target
          ? stepToward(from, mine.target, ms)
          : from;
      if (to.x === from.x && to.y === from.y) {
        if (!mine.moving || !ms) return;
        mine.moving = false;
        mine.target = null;
        send(step(mine));
        return;
      }
      mine.place = to;
      mine.moving = true;
      if (now - sent < SEND_EVERY_MS) return;
      sent = now;
      send(step(mine));
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      keys.close();
    };
  }, [send, floorRef, lead]);

  const walkTo = useCallback(
    (to: Point) => {
      const { place: from } = walk.current;
      if (from && from.x === to.x && from.y === to.y) return;
      walk.current.target = to;
      lead(from ? { from, to } : null);
      if (from) {
        walk.current.moving = true;
        send({ type: 'walk', ...from, still: false, to });
      }
    },
    [lead, send],
  );
  const here = useCallback(() => walk.current.place, []);
  return { here, path, walkTo };
}
