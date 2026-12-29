import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { AccountDialog, type AccountStep } from '../features/account/AccountDialog';
import { useAccount } from '../features/account/useAccount';
import { useMyFace } from '../features/avatar/useMyFace';
import { Media } from '../features/camera/MediaControls';
import { useCamera } from '../features/camera/useCamera';
import { useMicrophone } from '../features/camera/useMicrophone';
import { Arrive } from '../features/enter/Arrive';
import { Enter } from '../features/enter/Enter';
import { SCREENS } from '../features/games/screens';
import { nextShown, type Shown } from '../features/games/shown';
import { Home } from '../features/home/Home';
import { LostBanner } from '../features/room/LostBanner';
import { RoomOver } from '../features/room/RoomOver';
import { createRoom, joinRoom, leaveRoom, type Profile, type Room } from '../features/room/room';
import { useRejoin } from '../features/room/useRejoin';
import { useRoom } from '../features/room/useRoom';
import { Space } from '../features/space/Space';
import { Problem } from '../shared/lib/api';
import { codeIn, HOME, isRoom, NEW_ROOM, roomPath } from '../shared/lib/routes';
import { slide, type Direction } from '../shared/lib/slide';
import { useLatest } from '../shared/lib/useLatest';
import { LeaveToast } from '../shared/ui/LeaveToast';
import { useBackButton } from './useBackButton';

type Screen = 'home' | 'arrive' | 'enter' | 'room';
const addressOf = ({ seat }: Room) => roomPath(seat.code);
/** What the address leads to, for somebody who isn't in a room. */
const screenHere = (): Screen => (codeIn() ? 'arrive' : isRoom() ? 'enter' : 'home');

/** The way into a room and out of it. What happens inside belongs to each game. */
export function App() {
  const [screen, setScreen] = useState(screenHere);
  const [invite, setInvite] = useState(() => codeIn());
  const [room, setRoom] = useState<Room | null>(null);
  /** Of the room they were invited to. */
  const [title, setTitle] = useState('');
  const account = useAccount();
  const [dialog, setDialog] = useState<AccountStep | null>(null);
  const [face, setFace] = useMyFace();
  const [asking, setAsking] = useState(false);
  const shared = useRoom(room, room?.profile.avatar === 'face' ? face : null);
  const { news, ending, setCamera, setMic } = shared;
  const now = useLatest({ screen, room, invite, ending });
  const go = (direction: Direction, to: Screen) => slide(direction, () => setScreen(to));
  useRejoin(room, ending, setRoom);
  const [unsaved, setUnsaved] = useState(false);
  const [lastShown, setShown] = useState<Shown | null>(null);
  // Worked out before anything is drawn, because a game that is off the page for a moment has lost its photos.
  const shown = room && nextShown(lastShown, { news, ending, unsaved });
  if (shown !== lastShown) setShown(shown);

  const camera = useCamera(!!room || screen === 'enter');
  const track = camera.state === 'ready' ? camera.track : null;
  useEffect(() => setCamera(track), [track, setCamera]);
  const mic = useMicrophone(!!room);
  useEffect(() => setMic(mic.track), [mic.track, setMic]);
  const media = useMemo(() => ({ camera, mic }), [camera, mic]);

  const showRoom = useCallback((made: Room) => {
    history.replaceState(null, '', addressOf(made));
    slide('down', () => {
      setRoom(made);
      setScreen('room');
    });
  }, []);
  const openDoor = useCallback((of: string) => {
    slide('down', () => {
      setTitle(of);
      setScreen('enter');
    });
  }, []);
  const enter = async (profile: Profile) => {
    try {
      const made = await (invite ? joinRoom(invite, profile) : createRoom(profile));
      // They left while it was being made, so give the place up again.
      if (now.current.screen !== 'enter' || now.current.invite !== invite) return leaveRoom(made);
      if (account.account) account.remember(made.profile);
      showRoom(made);
    } catch (error) {
      if (now.current.screen !== 'enter') return;
      const status = error instanceof Problem ? error.status : 0;
      // Somebody else got there first, or the room closed meanwhile. The link's page says which.
      if (invite && (status === 409 || status === 404)) return go('up', 'arrive');
      throw error;
    }
  };

  /** Ends everything about this session, and shows the page for the current address. */
  const reset = useCallback(() => {
    const { room: old, ending: why } = now.current;
    // When it's open in another tab, the place belongs to that one now.
    if (old && why !== 'replaced') leaveRoom(old);
    const next = screenHere();
    slide(next === 'home' ? 'up' : 'down', () => {
      setAsking(false);
      setRoom(null);
      setInvite(codeIn());
      setTitle('');
      setScreen(next);
    });
  }, [now]);
  const goHome = () => {
    history.replaceState(null, '', HOME);
    reset();
  };
  const newRoom = () => {
    history.pushState(null, '', NEW_ROOM);
    reset();
  };
  /** Somebody new is asked once whether they want an account. */
  const start = () => (account.available && !account.account ? setDialog('choose') : newRoom());
  const closeDialog = useCallback(() => setDialog(null), []);
  /** In a room, or still holding photos from one. */
  const inside = !!room && (!ending || !!shown);
  const askToLeave = () => (inside ? setAsking(true) : goHome());
  const stay = useCallback(() => setAsking(false), []);

  // Pressing Back again, while it's asking, goes through.
  useBackButton(inside && !asking ? addressOf(room) : null, () => setAsking(true), reset);
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, [screen]);

  const Game = shown && SCREENS[shown.id];
  return (
    <>
      <video ref={camera.videoRef} className="camera" playsInline muted aria-hidden="true" tabIndex={-1} />
      {screen === 'home' && (
        <Home
          onStart={start}
          username={account.account?.username}
          onAccount={account.available ? () => setDialog(account.account ? 'mine' : 'up') : undefined}
        />
      )}
      {dialog && (
        <AccountDialog
          handle={account}
          start={dialog}
          onGuest={() => {
            closeDialog();
            newRoom();
          }}
          onSignedIn={() => {
            closeDialog();
            if (dialog === 'choose') newRoom();
          }}
          onClose={closeDialog}
        />
      )}
      {screen === 'arrive' && invite && <Arrive code={invite} onReturn={showRoom} onOpen={openDoor} onNew={newRoom} />}
      {screen === 'enter' && (
        <Enter
          title={invite ? title : undefined}
          last={account.account}
          camera={camera}
          face={face}
          onFace={setFace}
          onEnter={enter}
          onLeave={goHome}
        />
      )}
      {screen === 'room' && room && ending && !shown && <RoomOver ending={ending} onNew={newRoom} />}
      <Media value={media}>
        {inside &&
          screen === 'room' &&
          (Game ? (
            <Game
              key={shown.visit}
              shared={shared}
              camera={camera}
              title={room.title}
              isHost={room.host}
              over={shown.over}
              onUnsaved={setUnsaved}
              onLeave={shown.over ? () => setShown(null) : shared.leaveGame}
            />
          ) : (
            <Space key={room.seat.you} room={room} shared={shared} camera={camera} face={face} onLeave={askToLeave} />
          ))}
      </Media>
      {inside && !ending && <LostBanner shared={shared} />}
      {inside && asking && (
        <LeaveToast
          title="Leave the room?"
          text={
            shown?.over
              ? 'Photos you haven’t downloaded will be lost.'
              : room.host
                ? 'The room will close for both of you.'
                : 'You can come back with the same link.'
          }
          onStay={stay}
          onLeave={goHome}
        />
      )}
    </>
  );
}
