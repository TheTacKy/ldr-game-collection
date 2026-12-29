import { useRef, useState, type FormEvent } from 'react';
import { TopBar } from '../../shared/ui/TopBar';
import { CameraMessage } from '../camera/CameraMessage';
import { LiveVideo } from '../camera/LiveVideo';
import type { Camera } from '../camera/useCamera';
import { RoomProblem, type Profile } from '../room/room';
import { Avatar, AVATARS } from './Avatar';

interface Props {
  title: string;
  camera: Camera;
  /** Rejects with a RoomProblem. */
  onEnter: (profile: Profile) => Promise<void>;
  onLeave: () => void;
}

/** The last stop before the room: who you are, and a look in the mirror. */
export function Enter({ title, camera, onEnter, onLeave }: Props) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const nameWrong = problem?.field === 'name';

  function show(found: RoomProblem) {
    setProblem(found);
    if (found.field === 'name') nameRef.current?.focus();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) return show(new RoomProblem('Add your name.', 'name'));
    if (!avatar) return show(new RoomProblem('Pick an avatar.'));
    setProblem(null);
    setBusy(true);
    try {
      await onEnter({ name, avatar });
    } catch (error) {
      setBusy(false);
      show(error instanceof RoomProblem ? error : new RoomProblem('You couldn’t enter the room. Try again.'));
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
        <div className="mirror">
          {camera.state === 'ready' && camera.track ? (
            <LiveVideo track={camera.track} mirrored label="Your camera" />
          ) : (
            <CameraMessage camera={camera} />
          )}
        </div>
        <form className="enter" onSubmit={submit} noValidate>
          <h1>{title}</h1>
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
            {AVATARS.map(({ id, name: label }) => (
              <label className="choice" key={id}>
                <input
                  type="radio"
                  name="avatar"
                  checked={avatar === id}
                  onChange={() => {
                    setAvatar(id);
                    setProblem(null);
                  }}
                />
                <span>
                  <Avatar id={id} />
                  {label}
                </span>
              </label>
            ))}
          </fieldset>
          {!nameWrong && message}
          <button type="submit" className="button primary big" disabled={busy}>
            {busy ? 'Entering…' : 'Enter'}
          </button>
        </form>
      </main>
    </div>
  );
}
