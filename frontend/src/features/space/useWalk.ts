import { useCallback, useEffect, useRef, useState } from 'react';
import type { Path } from '../room/places';
import type { Floor, Point } from '../room/room';
import type { SharedRoom } from '../room/useRoom';
import { useLatest } from '../../shared/lib/useLatest';
import { perfEvent } from '../../shared/lib/perf';
import { frameLoop } from './frameLoop';
import { HeldKeys } from './heldKeys';
import { stepBy, stepToward } from './walk';

const SEND_EVERY_MS = 50;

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
  const wake = useRef<() => void>(() => undefined);
  const listeners = useRef(new Set<() => void>());
  const subscribe = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);
  const floorRef = useLatest(floor);

  // The server says where you start: at the entrance, where you were before a reload, or beside the last game.
  const start = news?.people.find((p) => p.id === me)?.place;
  useEffect(() => {
    if (!start || walk.current.place) return;
    walk.current.place = start;
    // An arrow may already be held while the room was connecting.
    wake.current();
  }, [start]);

  // Steps taken while the connection was lost never arrived.
  useEffect(() => {
    if (walk.current.place) send(step(walk.current));
  }, [connection, send]);

  const lead = useCallback((path: Path | null) => {
    if (walk.current.path !== path) setPath((walk.current.path = path));
  }, []);

  useEffect(() => {
    let sent = 0;
    const loop = frameLoop((ms, now) => {
      const mine = walk.current,
        from = mine.place;
      if (!from) return false;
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
        if (!mine.moving) return false;
        mine.moving = false;
        mine.target = null;
        send(step(mine));
        perfEvent('space.walk.idle');
        return false;
      }
      mine.place = to;
      mine.moving = true;
      listeners.current.forEach((listener) => listener());
      if (now - sent >= SEND_EVERY_MS) {
        sent = now;
        send(step(mine));
      }
      return true;
    });
    const keys = new HeldKeys(window, loop.run);
    wake.current = loop.run;
    if (walk.current.target) loop.run();
    return () => {
      loop.stop();
      wake.current = () => undefined;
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
        wake.current();
      }
    },
    [lead, send],
  );
  const here = useCallback(() => walk.current.place, []);
  return { here, path, walkTo, subscribe };
}
