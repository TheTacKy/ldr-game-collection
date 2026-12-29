import { useCallback, useEffect, useRef, useState } from 'react';
import type { Floor, Point } from '../room/room';
import type { SharedRoom } from '../room/useRoom';
import { useLatest } from '../../shared/lib/useLatest';
import { HeldKeys } from './heldKeys';
import { stepBy, stepToward } from './walk';

const SEND_EVERY_MS = 50;
/** After a pause, such as the tab being hidden, walk on from here instead of leaping ahead. */
const LONGEST_STEP_MS = 100;

/** Your own avatar. It moves at once here, and the other person hears about it. */
export function useWalk({ news, me, send, connection }: SharedRoom, floor: Floor) {
  const [place, setPlace] = useState<Point | null>(null);
  const walk = useRef({ place: null as Point | null, target: null as Point | null, moving: false });
  const floorRef = useLatest(floor);

  // The server says where you start: at the entrance, where you were before a reload, or beside the last game.
  const start = news?.people.find((p) => p.id === me)?.place;
  useEffect(() => {
    if (!start || walk.current.place) return;
    walk.current.place = start;
    setPlace(start);
  }, [start]);

  // Steps taken while the connection was lost never arrived.
  useEffect(() => {
    const { place: here, moving } = walk.current;
    if (here) send({ type: 'walk', ...here, still: !moving });
  }, [connection, send]);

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
      if (keys.down.size) mine.target = null;
      const to = keys.down.size
        ? stepBy(from, keys.down, ms, floorRef.current)
        : mine.target
          ? stepToward(from, mine.target, ms)
          : from;
      if (to.x === from.x && to.y === from.y) {
        if (!mine.moving || !ms) return;
        mine.moving = false;
        mine.target = null;
        send({ type: 'walk', ...to, still: true });
        return;
      }
      mine.place = to;
      mine.moving = true;
      setPlace(to);
      if (now - sent < SEND_EVERY_MS) return;
      sent = now;
      send({ type: 'walk', ...to, still: false });
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      keys.close();
    };
  }, [send, floorRef]);

  const walkTo = useCallback((to: Point) => {
    walk.current.target = to;
  }, []);
  return { place, walkTo };
}
