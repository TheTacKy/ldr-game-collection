import { useEffect, useState } from 'react';
import type { Camera } from '../../camera/useCamera';
import { pictureOf } from '../../room/PersonTile';
import type { SharedRoom } from '../../room/useRoom';
import { playersOf } from '../frame/players';
import type { TurnsState } from '../turns/TurnsGame';
import { canRecord, Replays, type Clip } from './replays';

export interface CharadesState extends TurnsState {
  /** Who wants the acting recorded: this person, both, or (as far as this person may know) the other. */
  replays: { mine: boolean; both: boolean; theyAsked: boolean };
}
/** The visit in which this person said no, until the server has heard it, so that a reload can't undo it. */
const REFUSED = 'ldr-no-replays';
const refusedIn = (visit: number | undefined) => {
  try {
    return visit !== undefined && sessionStorage.getItem(REFUSED) === String(visit);
  } catch {
    return false;
  }
};
const noteRefused = (visit: number | null) => {
  try {
    if (visit === null) sessionStorage.removeItem(REFUSED);
    else sessionStorage.setItem(REFUSED, String(visit));
  } catch {
    /* It still counts until a reload. */
  }
};

/** Records whoever is acting while both want that, and lets go of it all as soon as one of them doesn't. */
export function useReplays(shared: SharedRoom, camera: Camera, state: CharadesState | null) {
  const { play, news, me, lost } = shared;
  const visit = news?.game?.visit;
  const [able] = useState(canRecord);
  const [clips, setClips] = useState<readonly Clip[]>([]);
  const [replays] = useState(() => new Replays(setClips));
  const [refused, setRefused] = useState(() => refusedIn(visit));

  const said = state?.replays;
  const on = able && !!said?.both && !refused;
  const acting = on && state?.phase === 'play' && !lost && !playersOf(news?.people ?? [], me).paused;
  const track = acting ? pictureOf({ shared, camera, who: state.performer === me ? 'me' : 'other' }) : null;
  const { turn, done } = state ?? {};
  useEffect(() => {
    if (turn !== undefined && done !== undefined) replays.follow(track, { turn, done });
  }, [replays, track, turn, done]);
  useEffect(() => {
    if (!on) replays.clear();
  }, [replays, on]);
  useEffect(() => () => replays.clear(), [replays]);

  // The server hears a no as soon as it can, because the connection may be lost right now.
  useEffect(() => {
    if (!refused || !said) return;
    if (said.mine) return void play({ type: 'replays', on: false });
    setRefused(false);
    noteRefused(null);
  }, [refused, said, play]);

  return {
    able,
    on,
    mine: !!said?.mine && !refused,
    theyAsked: !!said?.theyAsked && !refused,
    recording: !!track,
    clips,
    agree: () => void play({ type: 'replays', on: true }),
    refuse: () => {
      replays.clear();
      setRefused(true);
      if (visit !== undefined) noteRefused(visit);
    },
    /** Lets go of every clip. */
    clear: () => replays.clear(),
  };
}
export type ReplaysHandle = ReturnType<typeof useReplays>;
