import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { changeRoom, createRoom, leaveRoom, RoomProblem, SIZES, TITLE_MAX, type Room, type RoomSize } from '../lib/room';

const Person = ({ x, y = 0 }: { x: number; y?: number }) => (
  <g transform={`translate(${x} ${y})`}><circle cx="0" cy="8" r="4" /><path d="M-7 22c0-5 3-7.5 7-7.5s7 2.5 7 7.5" /></g>
);
const ICONS: Record<RoomSize, ReactNode> = {
  1: <><path d="M10 8h7l2.5-4h9L31 8h7a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" /><circle cx="24" cy="16" r="5" /></>,
  2: <><Person x={15} y={2} /><Person x={33} y={2} /></>,
  '2+': <><Person x={9} y={2} /><Person x={27} y={2} /><path d="M42 11v10M37 16h10" /></>,
};

export interface Draft { size: RoomSize; title: string; password: string }
export const EMPTY_DRAFT: Draft = { size: 2, title: '', password: '' };

export const ROOM_FORM = 'room-form';

/**
 * The draft outlives this form, so going back up and returning loses nothing.
 * With a room already made (`made`), the same form changes it.
 */
export function CreateRoom({ draft, made, company, onCreated, onNext, onValid }: { onValid: (valid: boolean) => void; draft: RefObject<Draft>; made: Room | null; company: boolean; onNext: () => void; onCreated: (room: Room) => void }) {
  const [size, setSize] = useState(draft.current.size);
  const [title, setTitle] = useState(draft.current.title);
  const [password, setPassword] = useState(draft.current.password);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RoomProblem | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const liveRef = useRef(true);
  useEffect(() => { draft.current = { size, title, password }; }, [draft, size, title, password]);
  useEffect(() => {
    liveRef.current = true;
    if (!made) titleRef.current?.focus({ preventScroll: true });
    return () => { liveRef.current = false; };
  }, []);

  function show(found: RoomProblem) {
    setProblem(found);
    if (found.field) (found.field === 'title' ? titleRef : passwordRef).current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (made && !changed) return onNext();
    const name = title.trim();
    if (!name) return show(new RoomProblem('Add a title.', 'title'));
    // Nobody joins a shared camera, so it has no room on the server. Switching to one closes any that was open.
    if (size === 1 && company) return show(new RoomProblem('Friends are already here.'));
    if (size === 1) return onCreated({ title: name, size, host: true });
    if (password && password.length < 4) return show(new RoomProblem('Use at least 4 characters.', 'password'));
    setProblem(null); setBusy(true);
    try {
      const { hosted } = made ?? {};
      const room = await (made && hosted ? changeRoom({ ...made, hosted }, name, password, size) : createRoom(name, password, size));
      if (liveRef.current || hosted) onCreated(room); // A change still counts if they've moved on.
      else leaveRoom(room); // They left while it was being made, so close it again.
    } catch (error) {
      if (!liveRef.current) return;
      setBusy(false);
      show(error instanceof RoomProblem ? error : new RoomProblem('The room couldn’t be created. Try again.'));
    }
  }

  const changed = !made || title.trim() !== made.title || size !== made.size || (size !== 1 && password !== (made.password ?? ''));
  const valid = !busy && !!title.trim() && (size === 1 ? !company : !password || password.length >= 4);
  useEffect(() => { onValid(valid); }, [valid, onValid]);
  const note = (field: 'title' | 'password' | null) => problem && problem.field === field
    ? <p id={`${field}-problem`} className="problem" role="alert">{problem.message}</p> : null;
  const wrong = (field: 'title' | 'password') => problem?.field === field
    ? { 'aria-invalid': true, 'aria-describedby': `${field}-problem` } : {};
  return (
      <form id={ROOM_FORM} onSubmit={submit} noValidate>
        <h1>Create your room</h1>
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
        <button type="submit" className="button primary big" disabled={busy}>{made ? (busy ? 'Saving…' : changed ? 'Save changes' : 'Continue') : busy ? 'Creating room…' : 'Create room'}</button>
      </form>
  );
}
