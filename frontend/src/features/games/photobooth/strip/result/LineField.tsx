import { useEffect, useRef, useState } from 'react';
import { useLatest } from '../../../../../shared/lib/useLatest';
import { clipLine, SUGGESTIONS } from './line';

/** After a pause this long in typing, both see it on the strip. */
const PAUSE_MS = 500;

interface Props {
  /** What's on the strip now. */
  line: string;
  /** Whether that came from the other person. */
  theirs: boolean;
  onLine: (line: string) => void;
}

/** A line of their own under the photos. Either can write it, and the last change wins. */
export function LineField({ line, theirs, onLine }: Props) {
  /** What was typed here, until the other person writes something newer. */
  const [typed, setTyped] = useState<string | null>(null);
  /** Typing that hasn't been sent yet, which nothing may replace. */
  const unsent = useRef<{ text: string; timer: number } | null>(null);
  const tell = useLatest(onLine);

  useEffect(() => {
    if (theirs && !unsent.current) setTyped(null);
  }, [line, theirs]);

  const send = useRef(() => {
    if (!unsent.current) return;
    const { text, timer } = unsent.current;
    clearTimeout(timer);
    unsent.current = null;
    tell.current(text);
  }).current;
  useEffect(() => send, [send]); // Also when they go to another page before the pause.

  function change(next: string, wait = PAUSE_MS) {
    const text = clipLine(next);
    clearTimeout(unsent.current?.timer);
    setTyped(text);
    unsent.current = { text, timer: window.setTimeout(send, wait) };
  }
  const value = typed ?? line;
  const suggest = () => change(SUGGESTIONS[(SUGGESTIONS.indexOf(value) + 1) % SUGGESTIONS.length]!, 0);

  return (
    <div className="field line-field">
      <label htmlFor="strip-line">
        A line of your own <span className="legend-value">Up to 40 characters</span>
      </label>
      <div>
        <input
          id="strip-line"
          dir="auto"
          autoComplete="off"
          value={value}
          onChange={(e) => change(e.target.value)}
          onBlur={send}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) send();
          }}
        />
        <button type="button" className="button" onClick={suggest}>
          Suggest one
        </button>
      </div>
    </div>
  );
}
