import { useRef, useState, type FormEvent } from 'react';
import { Problem } from '../../shared/lib/api';
import { TopBar } from '../../shared/ui/TopBar';
import type { Camera } from '../camera/useCamera';
import type { SavedAvatar } from '../closet/closet';
import type { Closet } from '../closet/useCloset';
import { AvatarPicker } from '../dress/AvatarPicker';
import { Dressed } from '../dress/Dressed';
import { pickedFrom } from '../dress/wearing';

interface Props {
  /** The room to join, or nothing when making a new one. */
  title?: string;
  /** What somebody signed in was called last time. */
  lastName: string;
  closet: Closet;
  camera: Camera;
  /** Rejects with a Problem. */
  onEnter: (name: string, avatar: SavedAvatar) => Promise<void>;
  onLeave: () => void;
}

/** The last stop before the room: who you are, and how you look. */
export function Enter({ title, lastName, closet, camera, onEnter, onLeave }: Props) {
  const [typed, setName] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // Last time's may only be known a moment after this opens, and never replace what they chose themselves.
  const name = typed ?? lastName,
    picked = pickedFrom(closet.all, id, closet.chosen);
  const nameWrong = problem?.field === 'name';

  function pick(next: string) {
    setId(next);
    setProblem(null);
  }
  function show(found: Problem) {
    setProblem(found);
    if (found.field === 'name') nameRef.current?.focus();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) return show(new Problem('Add your username.', 'name'));
    setProblem(null);
    setBusy(true);
    try {
      await onEnter(name, picked);
    } catch (error) {
      setBusy(false);
      show(error instanceof Problem ? error : new Problem('You couldn’t enter the room. Try again.'));
    }
  }

  const message = problem && (
    <p id="enter-problem" className="problem" role="alert">
      {problem.message}
    </p>
  );
  return (
    <div className="page">
      <TopBar onLeave={onLeave} />
      <main className="enter-main">
        <div className="enter-stage">
          {closet.ready && (
            <div className="enter-person">
              <Dressed
                look={picked.look}
                picture={closet.faces.find((face) => face.id === picked.face)?.picture}
                walking
              />
            </div>
          )}
        </div>
        <form className="enter" onSubmit={submit} noValidate>
          <h1>{title ? `Join ${title}` : 'Create your avatar'}</h1>
          <p className="only-small">Best on a laptop. The games need more room than a phone has.</p>
          <div className="field">
            <label htmlFor="your-name">Your username</label>
            <input
              id="your-name"
              ref={nameRef}
              value={name}
              autoComplete="given-name"
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameWrong}
              aria-describedby={nameWrong ? 'enter-problem' : undefined}
            />
            {nameWrong && message}
          </div>
          {closet.ready ? (
            <AvatarPicker closet={closet} camera={camera} picked={picked} onPick={pick} />
          ) : (
            <div className="picker-loading" role="status">
              Loading your avatars…
            </div>
          )}
          {!nameWrong && message}
          <button type="submit" className="button primary big" disabled={busy || !closet.ready}>
            {busy ? 'Entering…' : title ? 'Enter' : 'Create room'}
          </button>
        </form>
      </main>
    </div>
  );
}
