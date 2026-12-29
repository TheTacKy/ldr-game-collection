import { useEffect, useState } from 'react';
import { TopBar } from '../../shared/ui/TopBar';
import { knock, returnToRoom, type Room } from '../room/room';

type Found = { at: 'looking' | 'full' | 'closed' } | { at: 'problem'; message: string };

interface Props {
  /** The code from an invite link. */
  code: string;
  /** This person was already in the room. */
  onReturn: (room: Room) => void;
  /** There is space for somebody new. */
  onOpen: (title: string) => void;
  onNew: () => void;
}

/** Follows an invite link, and says so when it leads nowhere. */
export function Arrive({ code, onReturn, onOpen, onNew }: Props) {
  const [found, setFound] = useState<Found>({ at: 'looking' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFound({ at: 'looking' });
    async function look() {
      const mine = await returnToRoom(code);
      if (!live) return;
      if (mine) return onReturn(mine);
      const door = await knock(code);
      if (!live) return;
      if (door && !door.full) return onOpen(door.title);
      setFound({ at: door ? 'full' : 'closed' });
    }
    look().catch((error: Error) => live && setFound({ at: 'problem', message: error.message }));
    return () => {
      live = false;
    };
  }, [code, attempt, onReturn, onOpen]);

  return (
    <div className="page">
      <TopBar />
      <main className="notice">
        {found.at === 'looking' ? (
          <p role="status">Finding the room…</p>
        ) : (
          <div role="alert">
            <h1>
              {found.at === 'problem'
                ? found.message
                : found.at === 'full'
                  ? 'This room is full'
                  : 'This room has closed'}
            </h1>
            {found.at === 'problem' ? (
              <button type="button" className="button primary big" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            ) : (
              <button type="button" className="button primary big" onClick={onNew}>
                Create a new room
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
