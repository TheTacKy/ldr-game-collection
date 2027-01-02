import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccountDialog, type AccountStep } from '../features/account/AccountDialog';
import { useAccount, type Account } from '../features/account/useAccount';
import { useMyFace } from '../features/avatar/useMyFace';
import { Media } from '../features/camera/MediaControls';
import { useCamera } from '../features/camera/useCamera';
import { useMicrophone } from '../features/camera/useMicrophone';
import { OfferDialog } from '../features/closet/OfferDialog';
import type { SavedAvatar } from '../features/closet/closet';
import { useCloset } from '../features/closet/useCloset';
import { ChangeLook, DressingNote, RoomLook } from '../features/dress/RoomLook';
import { pictureFor } from '../features/dress/wearing';
import { Arrive } from '../features/enter/Arrive';
import { Enter } from '../features/enter/Enter';
import { useScreen } from '../features/games/useScreen';
import { GameBoundary, NotOpened } from '../features/games/GameBoundary';
import { endedAlone, leaveText, nextShown, type Shown } from '../features/games/shown';
import { Home } from '../features/home/Home';
import { LostBanner } from '../features/room/LostBanner';
import { RoomOver } from '../features/room/RoomOver';
import { changeLook, createRoom, joinRoom, leaveRoom, type Profile, type Room } from '../features/room/room';
import { useRejoin } from '../features/room/useRejoin';
import { useRoom } from '../features/room/useRoom';
import { Space } from '../features/space/Space';
import { Problem } from '../shared/lib/api';
import { codeIn, HOME, isRoom, NEW_ROOM, roomPath } from '../shared/lib/routes';
import { slide, type Direction } from '../shared/lib/slide';
import { useLatest } from '../shared/lib/useLatest';
import { LeaveToast } from '../shared/ui/LeaveToast';
import { GoHome } from '../shared/ui/Logo';
import { Connecting } from '../shared/ui/Connecting';
import { useBackButton } from './useBackButton';
import './full.css';

type Screen = 'home' | 'arrive' | 'enter' | 'room';
const addressOf = ({ seat }: Room) => roomPath(seat.code);
/** What the address leads to, for somebody who isn't in a room. */
const screenHere = (): Screen => (codeIn() ? 'arrive' : isRoom() ? 'enter' : 'home');

/** The way into a room and out of it. What happens inside belongs to each game. */
export function App({
  initialDialog = null,
  starting = false,
  initialAccount,
}: {
  initialDialog?: AccountStep | null;
  /** They pressed Create a room before all of this was here. */
  starting?: boolean;
  initialAccount?: { available: boolean; known: boolean; account: Account | null };
}) {
  const [screen, setScreen] = useState(screenHere);
  const [invite, setInvite] = useState(() => codeIn());
  const [room, setRoom] = useState<Room | null>(null);
  /** Of the room they were invited to. */
  const [title, setTitle] = useState('');
  const account = useAccount(initialAccount);
  const [dialog, setDialog] = useState<AccountStep | null>(initialDialog);
  const [dressing, setDressing] = useState(false);
  const closet = useCloset(account.known, account.account, screen === 'enter' || dressing);
  /** The face being worn in this room. */
  const [face, setFace] = useMyFace();
  const [asking, setAsking] = useState(false);
  const shared = useRoom(room, room?.profile.look.ownFace ? face : null);
  const { news, ending, setCamera, setMic } = shared;
  const now = useLatest({ screen, room, invite, ending });
  const go = (direction: Direction, to: Screen) => slide(direction, () => setScreen(to));
  useRejoin(room, ending, setRoom);
  /** What the game says would be lost by leaving, and whether it stays open for that. */
  const [unsaved, setUnsaved] = useState({ lost: '', stays: false });
  const noteUnsaved = useCallback((lost: string, stays = true) => setUnsaved({ lost, stays: !!lost && stays }), []);
  const [lastShown, setShown] = useState<Shown | null>(null);
  // Worked out before anything is drawn, because a game that is off the page for a moment has lost its photos.
  const shown = room && nextShown(lastShown, { news, ending, unsaved: unsaved.stays });
  const [alone, setAlone] = useState(false);
  if (shown !== lastShown) {
    setShown(shown);
    setAlone(endedAlone(lastShown, shown, { news, ending }));
  }

  const camera = useCamera(!!room || screen === 'enter');
  useEffect(() => setCamera(camera.shown), [camera.shown, setCamera]);
  const mic = useMicrophone(!!room);
  useEffect(() => setMic(mic.track), [mic.track, setMic]);
  /** Who is talking without being heard, until this page is clicked. */
  const unheard = (shared.soundBlocked && news?.people.find((p) => p.id !== shared.me && p.mic)?.name) || null;
  const media = useMemo(() => ({ camera, mic, unheard }), [camera, mic, unheard]);

  const showRoom = useCallback((made: Room) => {
    history.replaceState(null, '', addressOf(made));
    slide('down', () => {
      setRoom(made);
      setScreen('room');
    });
  }, []);
  const openDoor = useCallback((of: string) => {
    // A direct visit is already on its destination page. Avoid sliding through the loading notice.
    setTitle(of);
    setScreen('enter');
  }, []);
  const resumeRoom = useCallback((made: Room) => {
    setRoom(made);
    setScreen('room');
  }, []);
  /** Notes what they wear from now on, for a reload and for next time. */
  const putOn = (avatar: SavedAvatar, picture: Blob | null, name: string) => {
    setFace(picture);
    closet.choose(avatar.id);
    if (account.account) account.remember(name, avatar.id);
  };
  const enter = async (name: string, avatar: SavedAvatar) => {
    const picture = pictureFor(avatar, closet.faces),
      profile: Profile = { name, look: avatar.look };
    try {
      const made = await (invite ? joinRoom(invite, profile) : createRoom(profile));
      // They left while it was being made, so give the place up again.
      if (now.current.screen !== 'enter' || now.current.invite !== invite) return leaveRoom(made);
      putOn(avatar, picture, made.profile.name);
      showRoom(made);
    } catch (error) {
      if (now.current.screen !== 'enter') return;
      const status = error instanceof Problem ? error.status : 0;
      // Somebody else got there first, or the room closed meanwhile. The link's page says which.
      if (invite && (status === 409 || status === 404)) return go('up', 'arrive');
      throw error;
    }
  };

  const wear = async (avatar: SavedAvatar) => {
    if (!room) return;
    const picture = pictureFor(avatar, closet.faces);
    setRoom(await changeLook(room, avatar.look));
    putOn(avatar, picture, room.profile.name);
  };
  // A new tab gets their place back, but not the picture of their face. The closet still has it.
  const chosen = closet.avatars.find(({ id }) => id === closet.chosen);
  const chosenFace = closet.faces.find(({ id }) => id === chosen?.face)?.picture ?? null;
  const bare = !!room?.profile.look.ownFace && !face;
  useEffect(() => {
    if (bare && chosenFace) setFace(chosenFace);
  }, [bare, chosenFace, setFace]);

  /** Ends everything about this session, and shows the page for the current address. */
  const reset = useCallback(() => {
    const { room: old, ending: why } = now.current;
    // When it's open in another tab, the place belongs to that one now.
    if (old && why !== 'replaced') leaveRoom(old);
    const next = screenHere();
    slide(next === 'home' ? 'up' : 'down', () => {
      setAsking(false);
      setRoom(null);
      setFace(null);
      setDressing(false);
      setInvite(codeIn());
      setTitle('');
      setScreen(next);
    });
  }, [now, setFace]);
  const goHome = () => {
    history.replaceState(null, '', HOME);
    reset();
  };
  const newRoom = () => {
    history.pushState(null, '', NEW_ROOM);
    reset();
  };
  // From the home page, so that it slides away like any other time.
  const started = useRef(!starting);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    newRoom();
  });
  const removeAccount = async () => {
    const id = account.account?.id;
    await account.remove();
    if (id) await closet.forget(id);
  };
  const closeDialog = useCallback(() => setDialog(null), []);
  /** In a room, or still holding photos from one. */
  const inside = !!room && (!ending || !!shown);
  const askToLeave = () => (inside ? setAsking(true) : goHome());
  const logoHome = () => (screen === 'home' ? scrollTo(0, 0) : askToLeave());
  const stay = useCallback(() => setAsking(false), []);
  const openLook = useCallback(() => setDressing(true), []);
  const closeLook = useCallback(() => setDressing(false), []);

  // Pressing Back again, while it's asking, goes through.
  useBackButton(inside && !asking ? addressOf(room) : null, () => setAsking(true), reset);
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, [screen]);

  const { Game, failed } = useScreen(shown?.id, [news?.soon?.game, ...(news?.people.map((p) => p.at) ?? [])]);
  /** A game that has started, but isn't here yet or doesn't know how it stands. */
  const opening = !!shown && !shown.over && !failed && !(Game && shared.heard === shown.visit);
  /** They've been in the lobby, which stays until the game is there. After a reload there's nothing to keep. */
  const [lobby, setLobby] = useState(false);
  if (lobby !== (!!room && (lobby || (!!news && !shown)))) setLobby(!lobby);
  return (
    <GoHome value={logoHome}>
      <video ref={camera.videoRef} className="camera" playsInline muted aria-hidden="true" tabIndex={-1} />
      {screen === 'home' && (
        <Home
          onStart={newRoom}
          username={account.account?.username}
          onAccount={account.available ? setDialog : undefined}
        />
      )}
      {dialog && <AccountDialog handle={{ ...account, remove: removeAccount }} start={dialog} onClose={closeDialog} />}
      {screen === 'arrive' && invite && (
        <Arrive code={invite} onReturn={resumeRoom} onOpen={openDoor} onNew={newRoom} />
      )}
      {screen === 'enter' && (
        <Enter
          title={invite ? title : undefined}
          lastName={account.account?.name ?? ''}
          closet={closet}
          camera={camera}
          onEnter={enter}
          onLeave={goHome}
        />
      )}
      {closet.offer && !dialog && !room && screen !== 'arrive' && <OfferDialog closet={closet} />}
      {screen === 'room' && room && ending && !shown && <RoomOver ending={ending} onNew={newRoom} />}
      {inside && screen === 'room' && !ending && (shown ? opening && !lobby : !news) && (
        <Connecting title={room.title} onLeave={askToLeave} />
      )}
      <Media value={media}>
        {inside &&
          screen === 'room' &&
          (!!news || !!shown) &&
          (failed ? (
            <NotOpened />
          ) : shown && Game && !opening ? (
            <GameBoundary key={shown.visit}>
              <Game
                key={shown.visit}
                shared={shared}
                camera={camera}
                title={room.title}
                isHost={room.host}
                over={shown.over}
                onUnsaved={noteUnsaved}
                onLeave={shown.over ? () => setShown(null) : shared.leaveGame}
              />
            </GameBoundary>
          ) : opening && !lobby ? null : (
            <ChangeLook value={openLook}>
              <Space
                key={room.seat.you}
                room={room}
                shared={shared}
                camera={camera}
                face={face}
                endedAlone={alone}
                opening={opening ? shown?.id : undefined}
                onLeave={askToLeave}
              />
              <DressingNote shared={shared} />
              {dressing && !ending && (
                <RoomLook shared={shared} closet={closet} camera={camera} onWear={wear} onClose={closeLook} />
              )}
            </ChangeLook>
          ))}
      </Media>
      {inside && !ending && <LostBanner shared={shared} />}
      {inside && asking && (
        <LeaveToast
          title="Leave the room?"
          text={leaveText({ over: !!shown?.over, host: room.host, lost: shown ? unsaved.lost : '' })}
          onStay={stay}
          onLeave={goHome}
        />
      )}
    </GoHome>
  );
}
