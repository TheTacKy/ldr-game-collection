import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoom, holdRoom, RoomProblem, SIZES, TITLE_MAX, type Room, type RoomSize } from '../lib/room';

const Person = ({ x, y = 0 }: { x: number; y?: number }) => (
  <g transform={`translate(${x} ${y})`}><circle cx="0" cy="8" r="4" /><path d="M-7 22c0-5 3-7.5 7-7.5s7 2.5 7 7.5" /></g>
);
const ICONS: Record<RoomSize, ReactNode> = {
  1: <><path d="M10 8h7l2.5-4h9L31 8h7a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" /><circle cx="24" cy="16" r="5" /></>,
  2: <><Person x={15} y={2} /><Person x={33} y={2} /></>,
  4: <>{[6, 18, 30, 42].map((x) => <g key={x} transform={`translate(${x} 5) scale(.7)`}><Person x={0} /></g>)}</>,
};

export function CreateRoom({ onCreated, onClose }: { onCreated: (room: Room) => void; onClose: () => void }) {
  const [size, setSize] = useState<RoomSize>(2);
  const [title, setTitle] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef(true);
  useEffect(() => {
    const dialog = dialogRef.current!;
    liveRef.current = true;
    dialog.showModal();
    titleRef.current?.focus();
    return () => { liveRef.current = false; dialog.close(); };
  }, []);

  function show(found: RoomProblem) {
    setProblem(found);
    if (found.field) (found.field === 'title' ? titleRef : passwordRef).current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const name = title.trim();
    if (!name) return show(new RoomProblem('Add a title.', 'title'));
    // Nobody joins a shared camera, so there is nothing to open on the server.
    if (size === 1) return onCreated({ title: name, size });
    if (password && password.length < 4) return show(new RoomProblem('Use at least 4 characters.', 'password'));
    setProblem(null); setBusy(true);
    try {
      const room = await createRoom(name, password, size);
      if (liveRef.current) onCreated(room);
      else holdRoom(room)(); // They left while it was being made, so close it again.
    } catch (error) {
      if (!liveRef.current) return;
      setBusy(false);
      show(error instanceof RoomProblem ? error : new RoomProblem('The room couldn’t be created. Try again.'));
    }
  }

  const note = (field: 'title' | 'password' | null) => problem && problem.field === field
    ? <p id={`${field}-problem`} className="problem" role="alert">{problem.message}</p> : null;
  const wrong = (field: 'title' | 'password') => problem?.field === field
    ? { 'aria-invalid': true, 'aria-describedby': `${field}-problem` } : {};
  return (
    <dialog ref={dialogRef} className="room" aria-labelledby="room-heading" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <form onSubmit={submit} noValidate>
        <header>
          <h2 id="room-heading">Create your room</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
          </button>
        </header>
        <fieldset className="sizes" disabled={busy}>
          <legend className="sr-only">Who’s taking photos</legend>
          {SIZES.map(({ size: value, name }) => (
            <label className="choice" key={value}>
              <input type="radio" name="size" checked={size === value} onChange={() => { setSize(value); setProblem(null); }} />
              <span><svg viewBox="0 0 48 29" aria-hidden="true">{ICONS[value]}</svg>{name}</span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="room-title">Title</label>
          <input id="room-title" ref={titleRef} value={title} maxLength={TITLE_MAX} autoComplete="off" onChange={(e) => setTitle(e.target.value)} {...wrong('title')} />
          {note('title')}
        </div>
        <div className="field">
          <label htmlFor="room-password">Password <span>(optional)</span></label>
          <input id="room-password" ref={passwordRef} value={size === 1 ? '' : password} disabled={size === 1} maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setPassword(e.target.value)} {...wrong('password')} />
          {note('password')}
        </div>
        {note(null)}
        <button type="submit" className="button primary big" disabled={busy}>{busy ? 'Creating room…' : 'Create room'}</button>
      </form>
    </dialog>
  );
}
