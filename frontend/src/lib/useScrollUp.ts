import { useEffect, useRef } from 'react';

const WHEEL = 60;
const SWIPE = 70;
/** Leftover movement from the last scroll must not count. */
const SETTLE_MS = 1000;

/** Calls `onUp` when someone at the top of the page keeps scrolling, swiping or paging up. */
export function useScrollUp(enabled: boolean, onUp: () => void) {
  const upRef = useRef(onUp);
  upRef.current = onUp;
  useEffect(() => {
    if (!enabled) return;
    const from = performance.now();
    let travelled = 0, last = 0, touchY: number | null = null, done = false;
    const up = () => { if (!done && scrollY <= 0 && performance.now() - from > SETTLE_MS) { done = true; upRef.current(); } };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // That's zooming.
      if (e.timeStamp - last > 250 || e.deltaY >= 0 || scrollY > 0) travelled = 0;
      last = e.timeStamp;
      if (e.deltaY < 0 && scrollY <= 0) travelled -= e.deltaMode ? e.deltaY * 30 : e.deltaY;
      if (travelled >= WHEEL) up();
    };
    const onStart = (e: TouchEvent) => { touchY = e.touches.length === 1 && scrollY <= 0 ? e.touches[0]!.clientY : null; };
    const onMove = (e: TouchEvent) => { if (touchY !== null && e.touches.length === 1 && e.touches[0]!.clientY - touchY > SWIPE) up(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'PageUp' || (e.key === 'ArrowUp' && document.activeElement === document.body)) up(); };
    const root = document.documentElement;
    root.style.overscrollBehaviorY = 'contain'; // Swiping down would otherwise reload the page on phones.
    addEventListener('wheel', onWheel, { passive: true });
    addEventListener('touchstart', onStart, { passive: true });
    addEventListener('touchmove', onMove, { passive: true });
    addEventListener('keydown', onKey);
    return () => {
      root.style.overscrollBehaviorY = '';
      removeEventListener('wheel', onWheel);
      removeEventListener('touchstart', onStart);
      removeEventListener('touchmove', onMove);
      removeEventListener('keydown', onKey);
    };
  }, [enabled]);
}
