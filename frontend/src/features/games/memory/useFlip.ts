import { useEffect, useState } from 'react';
import type { Face } from './state';

/** How long a card takes to turn over. The same as in memory.css. */
export const FLIP_MS = 350;

/** Shows a face at once, and forgets it only when a card would have finished turning back. */
export function follow(face: Face | null, show: (face: Face | null) => void): (() => void) | undefined {
  if (face) return void show(face);
  const timer = setTimeout(() => show(null), FLIP_MS);
  return () => clearTimeout(timer);
}

/** What to draw on the far side of a card: its face, or for a moment the one it just had. */
export function useFlip(face: Face | null): Face | null {
  const [held, setHeld] = useState(face);
  useEffect(() => follow(face, setHeld), [face]);
  return face ?? held;
}
