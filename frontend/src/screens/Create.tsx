import { useState, type RefObject } from 'react';
import { CreateRoom, type Draft } from '../components/CreateRoom';
import { JoinRoom } from '../components/JoinRoom';
import { StepButton } from '../components/StepButton';
import { TopBar } from '../components/TopBar';
import type { Room } from '../lib/room';

interface Props {
  /** The code from an invite link, which joins that room instead of making one. */
  invite: string | null;
  draft: RefObject<Draft>;
  room: Room | null;
  company: boolean;
  onRoom: (room: Room) => void;
  onHome: () => void;
  onUp?: () => void;
  onDown: () => void;
  onLeave: () => void;
}

export function Create({ invite, draft, room, company, onRoom, onHome, onUp, onDown, onLeave }: Props) {
  const [valid, setValid] = useState(false);
  return (
    <div className="page">
      <TopBar onLeave={onLeave} onUp={onUp} />
      <main className="room-main">
        <div className="room">
          {invite ? (
            <JoinRoom code={invite} onJoined={onRoom} onClose={onHome} />
          ) : (
            <CreateRoom draft={draft} made={room} company={company} onValid={setValid} onCreated={onRoom} />
          )}
        </div>
      </main>
      {!invite && valid && <StepButton direction="down" onStep={onDown} />}
    </div>
  );
}
