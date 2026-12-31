import { useEffect, type RefObject } from 'react';
import { useLatest } from '../../../shared/lib/useLatest';

export type KeyAction = 'brush' | 'fill' | 'eraser' | 'undo' | 'redo';
type Press = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;
const KEYS: Record<string, KeyAction> = { b: 'brush', f: 'fill', e: 'eraser', u: 'undo' };

/** What a key does while drawing. */
export function keyOf(e: Press, typing: boolean): KeyAction | null {
  if (typing || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (!e.ctrlKey && !e.metaKey) return KEYS[key] ?? null;
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo';
  return key === 'y' ? 'redo' : null;
}
const TYPING = 'textarea, select, [contenteditable], input:not([type=radio], [type=checkbox], [type=range])';

export function useKeys(on: boolean, act: (action: KeyAction) => void, drop: () => void) {
  const latest = useLatest({ act, drop });
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return latest.current.drop();
      const action = keyOf(e, e.target instanceof Element && e.target.matches(TYPING));
      if (!action) return;
      e.preventDefault();
      latest.current.act(action);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [on, latest]);
}

/** This far is one step: less than any mouse wheel turns at once, and a small movement on a trackpad. */
const NOTCH = 50;
/** Calls `step` with 1 for every notch the wheel is turned up over an element, and -1 for down. */
export function useWheel(ref: RefObject<HTMLElement | null>, on: boolean, step: (by: 1 | -1) => void) {
  const latest = useLatest(step);
  useEffect(() => {
    const element = ref.current;
    if (!on || !element) return;
    let turned = 0;
    const turn = (e: WheelEvent) => {
      if (e.ctrlKey) return; // Zooms in on everything.
      e.preventDefault();
      // Some browsers count in lines.
      turned += e.deltaMode ? e.deltaY * NOTCH : e.deltaY;
      if (Math.abs(turned) < NOTCH) return;
      latest.current(turned < 0 ? 1 : -1);
      turned = 0;
    };
    element.addEventListener('wheel', turn, { passive: false });
    return () => element.removeEventListener('wheel', turn);
  }, [ref, on, latest]);
}
