import { useState, type RefObject } from 'react';
import { CreateRoom } from './CreateRoom';
import { JoinRoom } from './JoinRoom';
import { StepButton } from '../../../shared/ui/StepButton';
import { TopBar } from '../../../shared/ui/TopBar';
import type { Room } from '../room';

interface Props {
  /** The code from an invite link, which joins that room instead of making one. */
  invite: string | null;
  draft: RefObject<string>;
  onRoom: (room: Room) => void;
  onHome: () => void;
  onUp?: () => void;
  onDown: () => void;
  onLeave: () => void;
}

export function Create({ invite, draft, onRoom, onHome, onUp, onDown, onLeave }: Props) {
  const [valid, setValid] = useState(false);
  return (
    <div className="page">
      <TopBar onLeave={onLeave} onUp={onUp} />
      <main className="room-main">
        <div className="room">
          {invite ? (
            <JoinRoom code={invite} onJoined={onRoom} onClose={onHome} />
          ) : (
            <CreateRoom draft={draft} onValid={setValid} onCreated={onRoom} />
          )}
        </div>
      </main>
      {!invite && valid && <StepButton direction="down" onStep={onDown} />}
    </div>
  );
}
