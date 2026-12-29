import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { slide, type Direction } from '../../../shared/lib/slide';
import { useLatest } from '../../../shared/lib/useLatest';
import type { Start, StripChoice } from '../../room/room';
import type { Picks } from '../../room/roomLine';
import type { GameProps } from '../screens';
import { Lobby } from './lobby/Lobby';
import { useCutout } from './scene/cutout/useCutout';
import { Shoot } from './shoot/Shoot';
import { ChooseLayout } from './strip/choose/ChooseLayout';
import { layoutOf } from './strip/layouts';
import { Pick } from './strip/pick/Pick';
import { usePicks } from './strip/pick/usePicks';
import { Result } from './strip/result/Result';
import { usePhotos } from './strip/result/usePhotos';
import { stripCaption } from './strip/stripPicture';
import { useBooth } from './useBooth';
import { useSteps, type Screen } from './useSteps';

const BEFORE_PHOTOS: Screen[] = ['layout', 'lobby'];
/** Where picks from the others belong. Elsewhere they'd change the next set of photos. */
const WITH_PHOTOS: Screen[] = ['shoot', 'pick', 'result'];
const DEFAULT_STRIP: StripChoice = { layout: '1x4', title: true, date: true };
const sameStrip = (a: StripChoice, b: StripChoice) => a.layout === b.layout && a.title === b.title && a.date === b.date;

/** Choose a strip, pose together, then pick the best photos. */
export function Photobooth({ shared, camera, title, isHost, onLeave }: GameProps) {
  const [screen, setScreen] = useState<Screen>(isHost && !shared.resumed ? 'layout' : 'lobby');
  const [strip, setStrip] = useState(DEFAULT_STRIP);
  const [start, setStart] = useState<Start | null>(null);
  const [photos, showPhotos] = usePhotos();
  const [notice, setNotice] = useState('');
  /** After a reload the host takes the strip from the server, instead of the other way round. */
  const adoptStrip = useRef(shared.resumed);
  const allTaken = useRef(false);
  /** True as soon as photos begin, because a stop can arrive before the slide to that page has. */
  const shooting = useRef(false);
  const { picks, showMine, receive, clearPicks, forgetWaiting } = usePicks();
  const now = useLatest({ screen, start });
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
    const { screen: at, start: current } = now.current;
    if (round !== current?.round || !WITH_PHOTOS.includes(at)) return;
    if (receive(theirs, !!from && from === shared.me)) setStrip((s) => ({ ...s, layout }));
  };

  const { scene, changeScene } = useBooth(shared, {
    onLobby: ({ strip: theirs, round, picked }) => {
      if (adoptStrip.current || (!isHost && now.current.screen === 'lobby')) setStrip(theirs);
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
  const { send, lobby, ending } = shared;
  const choose = (next: number[], layout = strip.layout) => {
    showMine(next, send({ type: 'picks', round: start?.round, picks: next, layout }));
    setStrip({ ...strip, layout });
  };
  useEffect(() => {
    if (isHost && lobby && !sameStrip(lobby.strip, strip)) send({ type: 'strip', strip });
  }, [isHost, lobby, strip, send]);

  const cutout = useCutout(camera.state === 'ready');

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

  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, [screen]);

  const layout = layoutOf(strip.layout);
  // Picks beyond the current layout are kept, so trying a smaller one loses nothing.
  const shownPicks = useMemo(
    () => picks.filter((p) => p < photos.length).slice(0, layout.slots),
    [picks, photos, layout],
  );
  const caption = useMemo(() => stripCaption(title, strip), [title, strip, photos]);

  const { up, down } = useSteps({
    screen,
    canGoBack: !ending && isHost,
    go: (direction, to) => {
      // Nobody is photographed while they're away from the lobby.
      if (screen === 'lobby') sayReady(false);
      go(direction, to);
    },
    picked: shownPicks.length === layout.slots,
  });

  const friendWaiting = !!lobby?.people.some((p) => p.ready && p.id !== shared.me);
  const strips = { photos, picks: shownPicks, layout, caption, friendWaiting, onRetake: retake, onLeave };
  const live = { shared, camera, cutout, onLeave };
  return (
    <>
      {screen === 'layout' && (
        <ChooseLayout title={title} strip={strip} onStrip={setStrip} onUp={up} onDown={down} onLeave={onLeave} />
      )}
      {screen === 'lobby' && (
        <Lobby
          {...live}
          title={title}
          isHost={isHost}
          scene={scene}
          onScene={changeScene}
          notice={notice}
          onReady={sayReady}
          onUp={up}
        />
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
    </>
  );
}
