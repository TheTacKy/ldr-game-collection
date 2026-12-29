import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LeaveToast } from '../shared/ui/LeaveToast';
import { layoutOf } from '../features/games/photobooth/strip/layouts';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  RoomProblem,
  type Lobby as LobbyNews,
  type Profile,
  type Room,
  type Start,
  type StripChoice,
} from '../features/room/room';
import type { Picks } from '../features/room/roomLine';
import { codeIn, HOME, isRoom, NEW_ROOM, roomPath } from '../shared/lib/routes';
import { slide, type Direction } from '../shared/lib/slide';
import { stripCaption } from '../features/games/photobooth/strip/stripPicture';
import { useBackButton } from './useBackButton';
import { useLatest } from '../shared/lib/useLatest';
import { usePhotos } from '../features/games/photobooth/strip/result/usePhotos';
import { usePicks } from '../features/games/photobooth/strip/pick/usePicks';
import { useRejoin } from '../features/room/useRejoin';
import { useRoom } from '../features/room/useRoom';
import { useSteps, type Screen } from '../features/games/photobooth/useSteps';
import { useCamera } from '../features/camera/useCamera';
import { useCutout } from '../features/games/photobooth/scene/cutout/useCutout';
import { Arrive } from '../features/enter/Arrive';
import { Enter } from '../features/enter/Enter';
import { ChooseLayout } from '../features/games/photobooth/strip/choose/ChooseLayout';
import { Create } from '../features/room/create/Create';
import { Home } from '../features/home/Home';
import { Lobby } from '../features/games/photobooth/lobby/Lobby';
import { Pick } from '../features/games/photobooth/strip/pick/Pick';
import { Result } from '../features/games/photobooth/strip/result/Result';
import { Shoot } from '../features/games/photobooth/shoot/Shoot';

const BEFORE_PHOTOS: Screen[] = ['layout', 'lobby'];
/** Where picks from the others belong. Elsewhere they'd change the next set of photos. */
const WITH_PHOTOS: Screen[] = ['shoot', 'pick', 'result'];
const DEFAULT_STRIP: StripChoice = { layout: '1x4', title: true, date: true };
const addressOf = ({ seat }: Room) => roomPath(seat.code);
const sameStrip = (a: StripChoice, b: StripChoice) => a.layout === b.layout && a.title === b.title && a.date === b.date;

/** What the address leads to, for somebody who isn't in a room. */
const screenHere = (): Screen => (codeIn() ? 'arrive' : isRoom() ? 'create' : 'home');

export function App() {
  const [screen, setScreen] = useState(screenHere);
  const [invite, setInvite] = useState(() => codeIn());
  const [room, setRoom] = useState<Room | null>(null);
  const [strip, setStrip] = useState(DEFAULT_STRIP);
  const [start, setStart] = useState<Start | null>(null);
  const [photos, showPhotos] = usePhotos();
  const [notice, setNotice] = useState('');
  const [asking, setAsking] = useState(false);
  const [title, setTitle] = useState('');
  const [titleProblem, setTitleProblem] = useState('');
  /** After a reload the host takes the strip from the server, instead of the other way round. */
  const adoptStrip = useRef(false);
  const allTaken = useRef(false);
  /** True as soon as photos begin, because a stop can arrive before the slide to that page has. */
  const shooting = useRef(false);
  const { picks, showMine, receive, clearPicks, forgetWaiting } = usePicks();
  const now = useLatest({ screen, room, strip, start, invite, title });
  const go = (direction: Direction, to: Screen) => slide(direction, () => setScreen(to));

  const begin = useCallback(
    (next: Start) => {
      shooting.current = true;
      allTaken.current = false;
      slide('down', () => {
        setStart(next);
        setStrip(next.strip);
        showPhotos([]);
        clearPicks();
        setNotice('');
        setScreen('shoot');
      });
    },
    [showPhotos, clearPicks],
  );
  const backToLobby = useCallback((why = '') => {
    if (!shooting.current) return;
    shooting.current = false;
    slide('up', () => {
      setNotice(why);
      setScreen('lobby');
    });
  }, []);

  const takePicks = ({ from, round, picks: theirs, layout }: Partial<Picks> & Omit<Picks, 'from'>) => {
    const { screen: at, start: current, room: ours } = now.current;
    if (round !== current?.round || !WITH_PHOTOS.includes(at)) return;
    if (receive(theirs, !!from && from === ours?.seat.you)) setStrip((s) => ({ ...s, layout }));
  };

  const shared = useRoom(room, {
    onLobby: ({ title, strip: theirs, round, picked }: LobbyNews) => {
      const guest = !now.current.room?.host;
      if (guest) setRoom((r) => (r && r.title !== title ? { ...r, title } : r));
      if (adoptStrip.current || (guest && now.current.screen === 'lobby')) setStrip(theirs);
      adoptStrip.current = false;
      if (picked) takePicks({ round, ...picked });
    },
    onStart: (next) => {
      if (BEFORE_PHOTOS.includes(now.current.screen)) begin(next);
    },
    onStop: () => {
      if (!allTaken.current) backToLobby('Someone stopped the photos.');
    },
    onConnected: forgetWaiting,
    onPicks: takePicks,
  });
  const { send, setCamera, lobby, ending } = shared;
  const endingRef = useLatest(ending);
  useRejoin(room, ending, setRoom);
  const choose = (next: number[], layout = strip.layout) => {
    showMine(next, send({ type: 'picks', round: start?.round, picks: next, layout }));
    setStrip({ ...strip, layout });
  };
  useEffect(() => {
    if (room?.host && lobby && !sameStrip(lobby.strip, strip)) send({ type: 'strip', strip });
  }, [room, lobby, strip, send]);

  // Wanted from the page that shows it, then on until they leave the room.
  const camera = useCamera(!!room || screen === 'enter');
  const cutout = useCutout(!!room && camera.state === 'ready');
  useEffect(() => setCamera(camera.track), [camera.track, setCamera]);

  const sayReady = useCallback(
    (ready: boolean) => {
      send({ type: 'ready', ready, round: lobby?.round });
    },
    [send, lobby],
  );
  const stopShoot = useCallback(
    (why = '') => {
      send({ type: 'stop', round: now.current.start?.round });
      backToLobby(why);
    },
    [now, send, backToLobby],
  );
  const finishShoot = useCallback(
    (blobs: Blob[]) => {
      if (!shooting.current) return; // They left just before the last one was ready.
      shooting.current = false;
      slide('down', () => {
        showPhotos(blobs);
        setScreen('pick');
      });
    },
    [showPhotos],
  );
  const noteTaken = useCallback(() => {
    allTaken.current = true;
  }, []);
  const retake = () =>
    slide('up', () => {
      showPhotos([]);
      clearPicks();
      setScreen('lobby');
    });

  const showRoom = useCallback((made: Room) => {
    adoptStrip.current = !!made.resumed;
    history.replaceState(null, '', addressOf(made));
    slide('down', () => {
      setRoom(made);
      setScreen(made.host && !adoptStrip.current ? 'layout' : 'lobby');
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
      const made = await (invite ? joinRoom(invite, profile) : createRoom(title, profile));
      // They left while it was being made, so give the place up again.
      if (now.current.screen !== 'enter' || now.current.invite !== invite) return leaveRoom(made);
      showRoom(made);
    } catch (error) {
      if (now.current.screen !== 'enter') return;
      const { status = 0, field = null, message = '' } = error instanceof RoomProblem ? error : {};
      // Somebody else got there first, or the room closed meanwhile. The link's page says which.
      if (invite && (status === 409 || status === 404)) return go('up', 'arrive');
      if (field !== 'title') throw error;
      setTitleProblem(message);
      go('up', 'create');
    }
  };

  /** Ends everything about this session, and shows the page for the current address. */
  const reset = useCallback(() => {
    if (now.current.room) {
      // The place now belongs to the other tab, so leave it alone.
      if (endingRef.current !== 'replaced') leaveRoom(now.current.room);
    }
    shooting.current = false;
    const next = screenHere();
    slide(next === 'home' ? 'up' : 'down', () => {
      setAsking(false);
      setNotice('');
      setRoom(null);
      setStart(null);
      setStrip(DEFAULT_STRIP);
      clearPicks();
      showPhotos([]);
      setInvite(codeIn());
      setTitle('');
      setTitleProblem('');
      setScreen(next);
    });
  }, [now, endingRef, showPhotos, clearPicks]);
  const goHome = () => {
    history.replaceState(null, '', HOME);
    reset();
  };
  const askToLeave = () => (room || photos.length ? setAsking(true) : goHome());
  const stay = useCallback(() => setAsking(false), []);

  // Pressing Back again, while it's asking, goes through.
  useBackButton(room && !asking ? addressOf(room) : null, () => setAsking(true), reset);
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, [screen]);

  const layout = layoutOf(strip.layout);
  // Picks beyond the current layout are kept, so trying a smaller one loses nothing.
  const shownPicks = useMemo(
    () => picks.filter((p) => p < photos.length).slice(0, layout.slots),
    [picks, photos, layout],
  );
  const caption = useMemo(() => stripCaption(room?.title, strip), [room?.title, strip, photos]);

  const newRoom = () => {
    history.pushState(null, '', NEW_ROOM);
    setInvite(null);
    go('down', 'create');
  };
  const { up, down } = useSteps({
    screen,
    canGoBack: !ending && !!room?.host,
    paused: asking,
    go: (direction, to) => {
      // Nobody is photographed while they're away from the lobby.
      if (screen === 'lobby') sayReady(false);
      go(direction, to);
    },
    picked: shownPicks.length === layout.slots,
  });

  const friendWaiting = !!lobby?.people.some((p) => p.ready && p.id !== shared.me);
  const strips = { photos, picks: shownPicks, layout, caption, friendWaiting, onRetake: retake, onLeave: askToLeave };
  const live = { shared, camera, cutout, onLeave: askToLeave };
  return (
    <>
      <video ref={camera.videoRef} className="camera" playsInline muted aria-hidden="true" tabIndex={-1} />
      {screen === 'home' && <Home onStart={newRoom} />}
      {screen === 'create' && (
        <Create
          draft={title}
          problem={titleProblem}
          onContinue={(next) => {
            setTitleProblem('');
            openDoor(next);
          }}
          onLeave={goHome}
        />
      )}
      {screen === 'arrive' && invite && <Arrive code={invite} onReturn={showRoom} onOpen={openDoor} onNew={newRoom} />}
      {screen === 'enter' && <Enter title={title} camera={camera} onEnter={enter} onLeave={goHome} />}
      {screen === 'layout' && (
        <ChooseLayout
          title={room?.title ?? ''}
          strip={strip}
          onStrip={setStrip}
          onUp={up}
          onDown={down}
          onLeave={askToLeave}
        />
      )}
      {screen === 'lobby' && room && (
        <Lobby {...live} room={room} notice={notice} onReady={sayReady} onHome={goHome} onUp={up} />
      )}
      {screen === 'shoot' && start && (
        <Shoot {...live} start={start} onDone={finishShoot} onStop={stopShoot} onTaken={noteTaken} />
      )}
      {screen === 'pick' && (
        <Pick
          {...strips}
          onLayout={({ id }) => choose(picks, id)}
          onPick={(next) => choose(next, strip.layout)}
          onDone={() => go('down', 'result')}
        />
      )}
      {screen === 'result' && <Result {...strips} onBack={() => go('up', 'pick')} />}
      {asking && <LeaveToast inRoom={!!room?.host} onStay={stay} onLeave={goHome} />}
    </>
  );
}
