import { useEffect, useRef } from 'react';
import { keyTaken } from './keys';
import { isSliding, whenSettled, type Direction } from './slide';

const WHEEL = 60;
const SWIPE = 60;
/** A pause this long means the next wheel movement is a new scroll, not the tail of the last. */
const PAUSE_MS = 200;

function atEdge(direction: Direction) {
  const { scrollHeight } = document.documentElement;
  return direction === 'up' ? scrollY <= 0 : scrollY + innerHeight >= scrollHeight - 1;
}

type Press = Pick<KeyboardEvent, 'key' | 'repeat' | 'defaultPrevented' | 'target'>;

/** Which way a key steps, if it does. `loose` is when nothing has the focus, so the arrows aren't wanted elsewhere. */
export function stepOfKey(e: Press, loose: boolean): Direction | null {
  if (e.repeat || e.defaultPrevented || keyTaken(e.key, e.target)) return null;
  if (e.key === 'PageUp' || (loose && e.key === 'ArrowUp')) return 'up';
  if (e.key === 'PageDown' || (loose && e.key === 'ArrowDown')) return 'down';
  return null;
}

/**
 * Calls `onStep` when someone scrolls past the top or bottom of the page.
 * One scroll is one step. A scroll made during a slide is kept (the latest
 * wins) and used as soon as the page has settled.
 */
export function useScrollSteps(onStep: (direction: Direction) => void) {
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  useEffect(() => {
    let kept: Direction | null = null;
    const ask = (direction: Direction) => {
      if (document.querySelector('[role="alertdialog"]')) return; // A question comes first.
      if (isSliding()) kept = direction;
      else if (atEdge(direction)) stepRef.current(direction);
    };
    const stopWaiting = whenSettled(() => {
      const next = kept;
      kept = null;
      if (next) requestAnimationFrame(() => ask(next));
    });

    const scroll = { direction: '' as Direction | '', start: 0, last: 0, size: 0, travelled: 0, used: false };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // Zooming, or sideways.
      const direction = e.deltaY > 0 ? 'down' : 'up',
        now = e.timeStamp;
      const size = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1);
      // Trackpads glide on after the fingers lift, fading out. A sudden jump in speed is a new push.
      const pushed = now - scroll.start > 300 && size > 30 && size > scroll.size * 2;
      if (direction !== scroll.direction || now - scroll.last > PAUSE_MS || pushed) {
        // Scrolling through a tall page must not carry on into the next one.
        Object.assign(scroll, { direction, start: now, travelled: 0, used: !isSliding() && !atEdge(direction) });
      }
      scroll.last = now;
      scroll.size = size;
      if (scroll.used) return;
      scroll.travelled += size;
      if (scroll.travelled >= WHEEL) {
        scroll.used = true;
        ask(direction);
      }
    };

    let touch: { y: number; up: boolean; down: boolean } | null = null;
    const onStart = (e: TouchEvent) => {
      const sliding = isSliding();
      touch =
        e.touches.length === 1
          ? { y: e.touches[0]!.clientY, up: sliding || atEdge('up'), down: sliding || atEdge('down') }
          : null;
    };
    const onMove = (e: TouchEvent) => {
      if (!touch) return;
      if (e.touches.length !== 1) {
        touch = null;
        return;
      }
      const moved = e.touches[0]!.clientY - touch.y;
      if (Math.abs(moved) < SWIPE) return;
      const direction = moved > 0 ? 'up' : 'down',
        allowed = touch[direction];
      touch = null;
      if (allowed) ask(direction);
    };
    const onKey = (e: KeyboardEvent) => {
      const direction = stepOfKey(e, document.activeElement === document.body);
      if (direction) ask(direction);
    };
    addEventListener('wheel', onWheel, { passive: true });
    addEventListener('touchstart', onStart, { passive: true });
    addEventListener('touchmove', onMove, { passive: true });
    addEventListener('keydown', onKey);
    return () => {
      stopWaiting();
      removeEventListener('wheel', onWheel);
      removeEventListener('touchstart', onStart);
      removeEventListener('touchmove', onMove);
      removeEventListener('keydown', onKey);
    };
  }, []);
}
