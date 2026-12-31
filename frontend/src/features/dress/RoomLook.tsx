import { createContext, useContext, useEffect, useState } from 'react';
import { Problem } from '../../shared/lib/api';
import { useDialog } from '../../shared/lib/useDialog';
import type { Camera } from '../camera/useCamera';
import type { SavedAvatar } from '../closet/closet';
import type { Closet } from '../closet/useCloset';
import type { SharedRoom } from '../room/useRoom';
import { AvatarPicker } from './AvatarPicker';
import { Dressed } from './Dressed';
import { pickedFrom } from './wearing';

/** Opens the menu below. Only there in the shared space, so nobody's look changes in the middle of a game. */
export const ChangeLook = createContext<(() => void) | null>(null);
export function ChangeLookButton() {
  const open = useContext(ChangeLook);
  return (
    open && (
      <button type="button" className="button small" onClick={open}>
        Change look
      </button>
    )
  );
}

/** Tells the other person why no game starts for now. */
export function DressingNote({ shared: { news, me } }: { shared: SharedRoom }) {
  const other = news?.people.find((p) => p.id !== me && p.dressing);
  return (
    <div className="lost" role="status">
      {other && <p>{other.name} is changing their look</p>}
    </div>
  );
}

interface Props {
  shared: SharedRoom;
  closet: Closet;
  camera: Camera;
  /** Rejects with a Problem. */
  onWear: (avatar: SavedAvatar) => Promise<void>;
  onClose: () => void;
}

/** Changing how you look without leaving the room. */
export function RoomLook({ shared, closet, camera, onWear, onClose }: Props) {
  const ref = useDialog();
  const { send, connection } = shared;
  const [id, setId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const picked = pickedFrom(closet.all, id, closet.chosen);
  // Said again on every new connection, which starts without it.
  useEffect(() => {
    send({ type: 'dressing', on: true });
    return () => void send({ type: 'dressing', on: false });
  }, [send, connection]);

  /** Whoever is wearing the face they delete gets their drawn one back in the room too. */
  async function removeFace(face: string) {
    const worn = closet.avatars.find((avatar) => avatar.id === closet.chosen);
    const wearing = worn?.face === face && shared.news?.people.find((p) => p.id === shared.me)?.look.ownFace;
    await closet.removeFace(face);
    if (wearing) await onWear({ ...worn, face: null, look: { ...worn.look, ownFace: false } });
  }
  async function wear(avatar: SavedAvatar) {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      await onWear(avatar);
      onClose();
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : 'You couldn’t change your look. Try again.');
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="account room-look"
      aria-labelledby="look-title"
      onCancel={onClose}
      onKeyDown={(e) => e.stopPropagation()} // Arrow keys would make them walk about behind it.
    >
      <h2 id="look-title">Change your look</h2>
      <div className="room-look-main">
        <div className="room-look-person">
          <Dressed look={picked.look} picture={closet.faces.find((face) => face.id === picked.face)?.picture} />
        </div>
        {closet.ready ? (
          <AvatarPicker
            closet={{ ...closet, removeFace }}
            camera={camera}
            picked={picked}
            onPick={(next) => {
              setProblem('');
              setId(next);
            }}
            onSaved={(avatar) => void wear(avatar)}
          />
        ) : (
          <p role="status">Loading your avatars…</p>
        )}
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <div className="customize-end">
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="button primary" disabled={busy || !closet.ready} onClick={() => wear(picked)}>
          Wear it
        </button>
      </div>
    </dialog>
  );
}
