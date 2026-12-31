import { useEffect, useState } from 'react';
import { Connecting } from '../../shared/ui/Connecting';
import { TopBar } from '../../shared/ui/TopBar';
import { knock, returnToRoom, type Room } from '../room/room';

type Found =
  | { at: 'looking' | 'full' | 'closed' }
  | { at: 'problem'; message: string }
  /** This person's own place is taken by another tab, or by a connection the server hasn't given up on yet. */
  | { at: 'in use'; open: string | null };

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
  const [attempt, setAttempt] = useState({ takeOver: false });
  useEffect(() => {
    let live = true;
    setFound({ at: 'looking' });
    async function look() {
      const mine = await returnToRoom(code, attempt.takeOver);
      if (!live) return;
      if (mine && mine !== 'in use') return onReturn(mine);
      const door = await knock(code);
      if (!live) return;
      if (door && mine) return setFound({ at: 'in use', open: door.full ? null : door.title });
      if (door && !door.full) return onOpen(door.title);
      setFound({ at: door ? 'full' : 'closed' });
    }
    look().catch((error: Error) => live && setFound({ at: 'problem', message: error.message }));
    return () => {
      live = false;
    };
  }, [code, attempt, onReturn, onOpen]);

  if (found.at === 'looking') return <Connecting />;
  return (
    <div className="page">
      <TopBar />
      <main className="notice">
        {found.at === 'in use' ? (
          <div role="alert">
            <h1>You’re already in this room</h1>
            <p>It’s open in another tab, or your last connection hasn’t closed yet.</p>
            <button type="button" className="button primary big" onClick={() => setAttempt({ takeOver: true })}>
              Use it here
            </button>
            {found.open !== null && (
              <button type="button" className="button big" onClick={() => onOpen(found.open!)}>
                Enter as somebody else
              </button>
            )}
          </div>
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
              <button type="button" className="button primary big" onClick={() => setAttempt({ takeOver: false })}>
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
