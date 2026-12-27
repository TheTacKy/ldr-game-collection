import { useEffect, useState } from 'react';
import { enterRoom, leaveRoom, type Room } from '../lib/room';

export function JoinRoom({
  code,
  onJoined,
  onClose,
}: {
  code: string;
  onJoined: (room: Room) => void;
  onClose: () => void;
}) {
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setProblem('');
    // The short wait lets React's development double-start cancel the first try.
    const timer = setTimeout(() => {
      enterRoom(code).then(
        (room) => (live ? onJoined(room) : leaveRoom(room)),
        (error: Error) => live && setProblem(error.message),
      );
    }, 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [code, attempt, onJoined]);
  if (!problem)
    return (
      <p className="room-message" role="status">
        Joining…
      </p>
    );
  return (
    <div className="room-message" role="alert">
      <h1>{problem}</h1>
      <div className="actions">
        <button type="button" className="button primary" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
        <button type="button" className="button" onClick={onClose}>
          Go to the home page
        </button>
      </div>
    </div>
  );
}
