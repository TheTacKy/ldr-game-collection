import { useEffect } from 'react';
import { joinRoom, type Room } from './room';
import type { Ending } from './roomLine';

/**
 * A friend whose phone was locked for a while loses their place, although the
 * room is still open. This goes back in through the link, if there's space.
 */
export function useRejoin(room: Room | null, ending: Ending | null, onRoom: (room: Room) => void) {
  useEffect(() => {
    if (ending !== 'closed' || !room || room.host) return;
    let live = true;
    joinRoom(room.seat.code, room.profile).then(
      (again) => {
        if (live) onRoom(again);
      },
      () => undefined, // It really is closed.
    );
    return () => {
      live = false;
    };
  }, [room, ending, onRoom]);
}
