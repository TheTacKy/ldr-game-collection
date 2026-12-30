import { useRef, useState, type FormEvent } from 'react';
import { Problem } from '../../shared/lib/api';
import { TopBar } from '../../shared/ui/TopBar';
import { FaceMaker } from '../avatar/FaceMaker';
import { lookOf } from '../avatar/look';
import { Avatar } from '../avatar/people';
import { useFaceUrl } from '../avatar/useFaceUrl';
import type { Camera } from '../camera/useCamera';
import type { Profile } from '../room/room';

const CHOICES = [
  { id: 'short', name: 'Short hair' },
  { id: 'bun', name: 'Bun' },
  { id: 'curls', name: 'Curls' },
  { id: 'long', name: 'Long hair' },
  { id: 'cap', name: 'Cap' },
  { id: 'beanie', name: 'Beanie' },
  { id: 'face', name: 'Your face' },
];

interface Props {
  /** The room to join, or nothing when making a new one. */
  title?: string;
  /** How they entered last time, for somebody signed in. */
  last: { name: string | null; avatar: string | null } | null;
  camera: Camera;
  face: Blob | null;
  onFace: (face: Blob | null) => void;
  /** Rejects with a Problem. */
  onEnter: (profile: Profile) => Promise<void>;
  onLeave: () => void;
}

/** The last stop before the room: who you are, and how you look. */
export function Enter({ title, last, camera, face, onFace, onEnter, onLeave }: Props) {
  const [typed, setName] = useState<string | null>(null);
  const [picked, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // An account may only be known a moment after this opens, and never replaces what they chose themselves.
  const name = typed ?? last?.name ?? '',
    avatar = picked ?? last?.avatar ?? '';
  const nameWrong = problem?.field === 'name';
  const faceUrl = useFaceUrl(face);
  const making = avatar === 'face' && !face;

  function choose(id: string) {
    setAvatar(id);
    setProblem(null);
    // The camera is only for making a face. Everybody else is asked in the room, if they want it.
    if (id === 'face') camera.start();
    else camera.stop();
  }
  function show(found: Problem) {
    setProblem(found);
    if (found.field === 'name') nameRef.current?.focus();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) return show(new Problem('Add your name.', 'name'));
    if (!avatar) return show(new Problem('Pick an avatar.'));
    if (making) return show(new Problem('Take a picture of your face, or pick another avatar.'));
    setProblem(null);
    setBusy(true);
    try {
      await onEnter({ name, avatar });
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
          {making ? (
            <FaceMaker camera={camera} onFace={onFace} />
          ) : (
            <>
              <div className="enter-person">
                <Avatar look={lookOf(avatar)} face={faceUrl} walking={!!avatar} />
              </div>
              {avatar === 'face' && (
                <>
                  <button type="button" className="button" onClick={() => onFace(null)}>
                    Take it again
                  </button>
                  <p className="hint">Your camera stays on in the room. You can turn it off there.</p>
                </>
              )}
            </>
          )}
        </div>
        <form className="enter" onSubmit={submit} noValidate>
          <h1>{title ? `Join ${title}` : 'Create your avatar'}</h1>
          <p className="only-small">Best on a laptop. The games need more room than a phone has.</p>
          <div className="field">
            <label htmlFor="your-name">Your name</label>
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
          <fieldset className="options avatars" aria-describedby={problem && !nameWrong ? 'enter-problem' : undefined}>
            <legend>Pick an avatar</legend>
            {CHOICES.map(({ id, name: label }) => (
              <label className="choice" key={id}>
                <input type="radio" name="avatar" checked={avatar === id} onChange={() => choose(id)} />
                <span>
                  <Avatar look={lookOf(id)} face={faceUrl} />
                  {label}
                </span>
              </label>
            ))}
          </fieldset>
          {!nameWrong && message}
          <button type="submit" className="button primary big" disabled={busy}>
            {busy ? 'Entering…' : title ? 'Enter' : 'Create room'}
          </button>
        </form>
      </main>
    </div>
  );
}
