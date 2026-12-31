import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useLatest } from '../../shared/lib/useLatest';
import { perfEvent } from '../../shared/lib/perf';
import { facing } from '../avatar/facing';
import type { Path } from '../room/places';
import type { Point } from '../room/room';
import { BEHIND_MS, glide, OWN_BEHIND_MS, resting, type Motion } from './glide';
import { dotsAlong, passedBy } from './path';

/** Units a second. Any slower, and their legs come to rest. */
const WALKING = 70;
/** After a pause, such as the tab being hidden. */
const LONGEST_STEP_MS = 100;

interface Stroll {
  start: Point;
  /** Where they really are by now. */
  where: () => Point;
  subscribe?: (listener: () => void) => () => void;
  /** Hears where the element was put. */
  placed: (at: Point) => void;
  path: Path | null;
  /** The floor's width, which its places are measured against. */
  width: number;
  other: boolean;
}

/**
 * Moves an element after somebody's real place. The element is moved directly, and state changes only when their
 * legs, their direction or their dots do, so a walk doesn't render the whole space sixty times a second.
 */
export function useStroll(ref: RefObject<HTMLElement | null>, stroll: Stroll) {
  const [walking, setWalking] = useState(false);
  const [left, setLeft] = useState(false);
  const [progress, setProgress] = useState<{ path: Path | null; count: number }>({ path: null, count: 0 });
  const { path } = stroll;
  const dots = useMemo(() => (path ? dotsAlong(path) : []), [path]);
  const latest = useLatest({ ...stroll, dots });
  const motion = useRef<Motion>({ ...stroll.start, vx: 0, vy: 0 });
  const wake = useRef<() => void>(() => undefined);
  const target = stroll.where();

  // Before the first picture, or everybody would flash up in the corner.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const put = ({ x, y }: Point) => {
      const share = 100 / latest.current.width; // The floor is a container, so its width is 100cqw.
      element.style.transform = `translate(${(x * share).toFixed(3)}cqw, ${(y * share).toFixed(3)}cqw)`;
      latest.current.placed({ x, y });
    };
    put(motion.current);
    let frame = 0,
      last = performance.now(),
      wasLeft = false,
      wasPath: Path | null = null,
      reached = 0;
    const tick = (time: number) => {
      frame = 0;
      const ms = Math.min(Math.max(0, time - last), LONGEST_STEP_MS);
      last = time;
      if (!ms) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const { where, path: way, dots: ahead, other } = latest.current,
        to = where(),
        from = motion.current;
      if (way !== wasPath) {
        wasPath = way;
        reached = 0;
        setProgress({ path: way, count: 0 });
      }
      if (resting(from, to)) {
        put(from); // Also accounts for a changed floor width while resting.
        perfEvent('avatar.motion.idle');
        setWalking(false);
        return;
      }
      const now = calm.matches
        ? { ...to, vx: ((to.x - from.x) * 1000) / ms, vy: ((to.y - from.y) * 1000) / ms }
        : glide(from, to, ms, other ? BEHIND_MS : OWN_BEHIND_MS);
      motion.current = now;
      put(now);
      setWalking(Math.hypot(now.vx, now.vy) > WALKING);
      setLeft((wasLeft = facing(wasLeft, now.vx)));
      // Never fewer than before, so that no dot comes back.
      if (way) {
        const count = Math.max(reached, passedBy(way, ahead, now));
        if (count !== reached) setProgress({ path: way, count: (reached = count) });
      }
      frame = requestAnimationFrame(tick);
    };
    const run = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    wake.current = run;
    run();
    return () => {
      wake.current = () => undefined;
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, latest]);

  // Remote steps arrive through props. Local steps can happen between renders.
  useLayoutEffect(() => {
    wake.current();
  }, [target.x, target.y, path, stroll.width, stroll.placed]);
  useLayoutEffect(() => stroll.subscribe?.(() => wake.current()), [stroll.subscribe]);

  return { walking, left, dots, passed: progress.path === path ? progress.count : 0 };
}
