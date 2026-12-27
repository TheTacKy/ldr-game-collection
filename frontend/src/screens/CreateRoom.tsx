import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TopBar } from '../components/TopBar';
import { createRoom, RoomProblem, TITLE_MAX, type Room } from '../lib/room';

interface Props { onCreated: (room: Room) => void; onSkip: () => void; onLeave: () => void }

export function CreateRoom({ onCreated, onSkip, onLeave }: Props) {
  const [title, setTitle] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef(true);
  useEffect(() => { liveRef.current = true; titleRef.current?.focus(); return () => { liveRef.current = false; }; }, []);

  function show(found: RoomProblem) {
    setProblem(found);
    if (found.field) (found.field === 'title' ? titleRef : passwordRef).current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!title.trim()) return show(new RoomProblem('Give your room a title.', 'title'));
    if (password && password.length < 4) return show(new RoomProblem('Use at least 4 characters, or leave it empty.', 'password'));
    setProblem(null); setBusy(true);
    try {
      const room = await createRoom(title, password);
      // If they left while it was being made, the unused room closes by itself.
      if (liveRef.current) onCreated(room);
    } catch (error) {
      if (!liveRef.current) return;
      setBusy(false);
      show(error instanceof RoomProblem ? error : new RoomProblem('The room couldn’t be created. Try again.'));
    }
  }

  const wrong = (field: 'title' | 'password') => problem?.field === field;
  return (
    <div className="page room">
      <TopBar onTitle={onLeave} />
      <main className="room-main">
        <h1>Create your room</h1>
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="room-title">Title</label>
            <input id="room-title" ref={titleRef} value={title} maxLength={TITLE_MAX} autoComplete="off" onChange={(e) => setTitle(e.target.value)} aria-invalid={wrong('title')} aria-describedby="title-note" />
            <p id="title-note" className={wrong('title') ? 'problem' : ''}>{wrong('title') ? problem!.message : 'This goes on your photo strip too.'}</p>
          </div>
          <div className="field">
            <label htmlFor="room-password">Password <span>(optional)</span></label>
            <input id="room-password" ref={passwordRef} value={password} maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setPassword(e.target.value)} aria-invalid={wrong('password')} aria-describedby="password-note" />
            <p id="password-note" className={wrong('password') ? 'problem' : ''}>{wrong('password') ? problem!.message : 'You’ll share it with friends, so make up a new one.'}</p>
          </div>
          <p className="problem" role="alert">{problem && !problem.field ? problem.message : ''}</p>
          <button type="submit" className="button primary big" disabled={busy}>{busy ? 'Creating room…' : 'Create room'}</button>
          <button type="button" className="button" disabled={busy} onClick={onSkip}>Skip, we’re sharing one camera</button>
        </form>
      </main>
    </div>
  );
}
