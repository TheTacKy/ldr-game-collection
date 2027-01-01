import { useEffect, useState } from 'react';
import { useLeaveWarning } from '../../../shared/lib/leaveWarning';
import { canRecord } from '../../../shared/lib/recording';
import type { Camera } from '../../camera/useCamera';
import { pictureOf } from '../../room/PersonTile';
import type { SharedRoom } from '../../room/useRoom';
import { playersOf } from '../frame/players';
import type { TurnsState } from '../turns/TurnsGame';
import { consent, type Said } from './consent';
import { Replays, type Clip } from './replays';

export interface CharadesState extends TurnsState {
  replays: Said;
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
export function useReplays(shared: SharedRoom, camera: Camera, state: CharadesState | null, over: boolean) {
  const { play, news, me, lost } = shared;
  const visit = news?.game?.visit;
  const [able] = useState(canRecord);
  const [clips, setClips] = useState<readonly Clip[]>([]);
  const [replays] = useState(() => new Replays(setClips));
  const [refused, setRefused] = useState(() => refusedIn(visit));

  const said = state?.replays;
  const { other, paused } = playersOf(news?.people ?? [], me);
  const who = state?.performer === me ? 'me' : 'other';
  const { turn, done = 0 } = state ?? {};
  const standing = consent({
    able,
    said,
    refused,
    acting: state?.phase === 'play',
    lost,
    paused,
    filmed: who === 'me' ? camera.state === 'ready' : !!other?.camera,
    seen: camera.state === 'ready',
    done,
    clips: clips.length,
    over,
  });
  useLeaveWarning(clips.length > 0);
  const { on, record } = standing;
  const track = record ? pictureOf({ shared, camera, who }) : null;
  useEffect(() => {
    if (turn !== undefined) replays.update(on, track, { turn, done });
  }, [replays, on, track, turn, done]);
  useEffect(() => () => replays.clear(), [replays]);

  // After the effect above, so the recorder and the clips are gone. Each new state asks again until it has arrived.
  useEffect(() => {
    if (said?.hear) play({ type: 'replays', heard: true });
  }, [said, play]);

  // The server hears a no as soon as it can, because the connection may be lost right now.
  useEffect(() => {
    if (!refused || !said) return;
    if (said.mine) return void play({ type: 'replays', on: false });
    setRefused(false);
    noteRefused(null);
  }, [refused, said, play]);

  return {
    ...standing,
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
