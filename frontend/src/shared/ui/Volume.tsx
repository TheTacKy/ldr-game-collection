import { useContext, useEffect, useRef, useState } from 'react';
import { Media } from '../../features/camera/MediaControls';
import { getVolume, isMuted, setMuted, setVolume } from '../lib/sounds';
import './volume.css';

/** How loud the site’s sounds are. On every page of a room. */
export function Volume() {
  const inRoom = !!useContext(Media);
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState(getVolume);
  const [off, setOff] = useState(isMuted);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const elsewhere = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    // Wherever the keyboard is: a click on the words in the panel leaves it nowhere.
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    addEventListener('keydown', escape);
    addEventListener('pointerdown', elsewhere);
    addEventListener('focusin', elsewhere);
    return () => {
      removeEventListener('keydown', escape);
      removeEventListener('pointerdown', elsewhere);
      removeEventListener('focusin', elsewhere);
    };
  }, [open]);
  if (!inRoom) return null;

  const mute = (next: boolean) => {
    setMuted(next);
    setOff(next);
  };
  return (
    <div ref={box} className="volume">
      <button
        ref={button}
        type="button"
        className="button small"
        aria-label="Sounds"
        aria-expanded={open}
        onClick={(e) => {
          // After a mouse click it lets go of the keyboard, or the space bar would press it again.
          if (e.detail) e.currentTarget.blur();
          setOpen(!open);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
          <path d={off || level === 0 ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11'} />
        </svg>
      </button>
      {open && (
        // A dialog, so that clicking in it doesn’t walk anybody across the space.
        <div className="volume-panel" role="dialog" aria-label="Sounds">
          <label>
            Sound volume
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={Math.round(level * 100)}
              aria-valuetext={`${Math.round(level * 100)}%${off ? ', muted' : ''}`}
              onChange={(e) => {
                setVolume(e.target.valueAsNumber / 100);
                setLevel(getVolume());
                mute(false);
              }}
            />
          </label>
          <button type="button" className="button small" onClick={() => mute(!off)}>
            {off ? 'Unmute sounds' : 'Mute sounds'}
          </button>
        </div>
      )}
    </div>
  );
}
