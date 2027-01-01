import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LeaveToast } from '../../../shared/ui/LeaveToast';
import { TopBar } from '../../../shared/ui/TopBar';
import { slide, type Direction } from '../../../shared/lib/slide';
import { useLatest } from '../../../shared/lib/useLatest';
import { ReactionBar } from '../../reactions/ReactionBar';
import { ReactionLayer } from '../../reactions/ReactionLayer';
import { nameOf } from '../../room/people';
import type { GameProps } from '../screens';
import { Lobby } from './lobby/Lobby';
import { isLinked } from './linked';
import type { Picks, Start, StripChoice } from './messages';
import { useCutout } from './scene/cutout/useCutout';
import { Shoot } from './shoot/Shoot';
import { ChooseLayout } from './strip/choose/ChooseLayout';
import { layoutOf } from './strip/layouts';
import { Pick } from './strip/pick/Pick';
import { usePicks } from './strip/pick/usePicks';
import { RetakeToast } from './strip/retake/RetakeToast';
import { Retaking } from './strip/retake/retaking';
import { useDoodles } from './strip/result/useDoodles';
import { Result } from './strip/result/Result';
import { usePhotos } from './strip/result/usePhotos';
import { FRAMES, stripCaption } from './strip/stripPicture';
import { useBooth } from './useBooth';
import { useSteps, type Screen } from './useSteps';

const BEFORE_PHOTOS: Screen[] = ['layout', 'lobby'];
/** Where picks from the others belong. Elsewhere they'd change the next set of photos. */
const WITH_PHOTOS: Screen[] = ['shoot', 'pick', 'result'];
const DEFAULT_STRIP: StripChoice = { layout: '1x4', title: true, date: true };
const PHOTOS_LOST = 'Photos you haven’t downloaded will be lost.';
const sameStrip = (a: StripChoice, b: StripChoice) => a.layout === b.layout && a.title === b.title && a.date === b.date;

/** Choose a strip, pose together, then pick the best photos. */
export function Photobooth({ shared, camera, title, isHost, over, onUnsaved, onLeave: leave }: GameProps) {
  /** Null until the server has said how things stand. */
  const [screen, setScreen] = useState<Screen | null>(null);
  const [strip, setStrip] = useState(DEFAULT_STRIP);
  /** The whole set, which the photos and picks belong to. */
  const [start, setStart] = useState<Start | null>(null);
  /** The one photo being taken again. */
  const [again, setAgain] = useState<Start | null>(null);
  const { photos, show: showPhotos, replace: replacePhoto } = usePhotos();
  const [clip, setClip] = useState<Blob | null>(null);
  const hasPhotos = photos.length > 0;
  useEffect(() => {
    onUnsaved(hasPhotos ? PHOTOS_LOST : '');
    return () => onUnsaved('');
  }, [hasPhotos, onUnsaved]);
  const [notice, setNotice] = useState('');
  const [asking, setAsking] = useState(false);
  const stay = useCallback(() => setAsking(false), []);
  const allTaken = useRef(false);
  /** True as soon as photos begin, because a stop can arrive before the slide to that page has. */
  const shooting = useRef(false);
  const { picks, showMine, receive, clearPicks, forgetWaiting } = usePicks();
  const now = useLatest({ screen, start, hasPhotos });
  const go = (direction: Direction, to: Screen) =>
    slide(direction, () => {
      setNotice('');
      setScreen(to);
    });

  const begin = useCallback(
    (next: Start) => {
      shooting.current = true;
      allTaken.current = false;
      slide('down', () => {
        setStart(next);
        setStrip(next.strip);
        showPhotos([]);
        setClip(null);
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

  const { play, news, me } = shared;
  const retaking = useMemo(
    () =>
      new Retaking({
        play,
        onEnd: (why, photo) =>
          slide('down', () => {
            if (photo) replacePhoto(photo.index, photo.blob);
            setAgain(null);
            setNotice(why);
            // Whoever reloaded has no photos to go back to.
            setScreen(now.current.hasPhotos ? 'pick' : 'lobby');
          }),
      }),
    [play, now, replacePhoto],
  );
  const beginRetake = (next: Start) => {
    retaking.begin(next);
    slide('up', () => {
      setAgain(next);
      setNotice('');
      setScreen('shoot');
    });
  };
  // The server can't say whether both have it any more.
  useEffect(() => {
    if (over) retaking.stop();
  }, [over, retaking]);

  const takePicks = ({ from, round, picks: theirs, layout }: Partial<Picks> & Omit<Picks, 'from'>) => {
    const { screen: at, start: current } = now.current;
    if (round !== current?.round || !at || !WITH_PHOTOS.includes(at)) return;
    if (receive(theirs, !!from && from === me)) setStrip((s) => ({ ...s, layout }));
  };

  const { booth, scene, changeScene, style, changeStyle } = useBooth(shared, {
    onBooth: (next) => {
      const { strip: theirs, set, picked, fresh } = next;
      const { screen: at } = now.current;
      // Opened or reloaded: everybody takes the strip from the server. After that, the host decides.
      if (!at) setScreen(isHost && fresh ? 'layout' : 'lobby');
      if (!at || (!isHost && at === 'lobby')) setStrip(theirs);
      if (picked) takePicks({ round: set, ...picked });
      const refused = retaking.heard(next, me);
      if (refused !== null) setNotice(`${otherName} would rather keep photo ${refused + 1}.`);
    },
    onStart: (next) => {
      const { screen: at } = now.current;
      if (next.only !== null) beginRetake(next);
      else if (!at || BEFORE_PHOTOS.includes(at)) begin(next);
    },
    onStop: () => {
      if (retaking.stop('The new photo was stopped, so the old one stays.')) return;
      if (!allTaken.current) backToLobby('Someone stopped the photos.');
    },
    onConnected: forgetWaiting,
    onPicks: takePicks,
  });
  const choose = (next: number[], layout = strip.layout) => {
    showMine(next, play({ type: 'picks', round: start?.round, picks: next, layout }));
    setStrip({ ...strip, layout });
  };
  useEffect(() => {
    if (isHost && screen && booth && !sameStrip(booth.strip, strip)) play({ type: 'strip', strip });
  }, [isHost, screen, booth, strip, play]);

  const book = useDoodles(shared);
  /** The layout they want instead, while asking whether what's drawn may go. */
  const [otherLayout, setOtherLayout] = useState<string | null>(null);
  const keepLayout = useCallback(() => setOtherLayout(null), []);
  useEffect(keepLayout, [screen, keepLayout]);
  const chooseLayout = (id: string) => {
    if (id !== book.sheet) book.turnTo(id);
    choose(picks, id);
  };

  const cutout = useCutout(camera.state === 'ready');

  const sayReady = useCallback(
    (ready: boolean) => {
      play({
        type: 'ready',
        ready,
        round: booth?.round,
        picked: booth?.choice.picked,
        prompts: booth?.prompts,
        timer: booth?.timer,
        clip: booth?.clip,
      });
    },
    [play, booth?.round, booth?.choice.picked, booth?.prompts, booth?.timer, booth?.clip],
  );
  const stopShoot = useCallback(
    (why = '') => {
      if (retaking.quit(why)) return;
      play({ type: 'stop', round: now.current.start?.round });
      backToLobby(why);
    },
    [now, play, backToLobby, retaking],
  );
  const finishShoot = useCallback(
    (blobs: Blob[]) => {
      if (retaking.taken(blobs[0]!)) return; // The other one has to have it too.
      if (!shooting.current) return; // They left just before the last one was ready.
      shooting.current = false;
      slide('down', () => {
        showPhotos(blobs);
        setScreen('pick');
      });
    },
    [showPhotos, retaking],
  );
  const noteTaken = useCallback(() => {
    allTaken.current = true;
  }, []);
  const retakeAll = () =>
    slide('up', () => {
      showPhotos([]);
      setClip(null);
      clearPicks();
      setNotice('');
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
  const caption = useMemo(() => stripCaption(title, strip, style.line), [title, strip, style.line, photos]);
  const frame = FRAMES.find((f) => f.id === style.frame) ?? FRAMES[0]!;

  const { up, down } = useSteps({
    screen,
    canGoBack: !over && isHost,
    go: (direction, to) => {
      // Nobody is photographed while they're away from the lobby.
      if (screen === 'lobby') sayReady(false);
      // Said even when nothing was changed, so that a reload doesn't come back to this page.
      if (screen === 'layout') play({ type: 'strip', strip });
      go(direction, to);
    },
    picked: shownPicks.length === layout.slots,
  });

  // Either of them may have photos by now, even if this device lost its own in a reload.
  const onLeave = () => (over || booth?.taken ? setAsking(true) : leave());
  const friendWaiting = !!news?.people.some((p) => p.id !== shared.me && booth?.ready.includes(p.id));
  const note = over
    ? 'The game has ended. Download your photos before you go back.'
    : friendWaiting
      ? 'A friend is ready to retake.'
      : notice;
  // Retaking needs both of them.
  const onRetake = over ? undefined : retakeAll;
  const nameFor = (id: string) => {
    const person = news?.people.find((p) => p.id === id);
    return person ? nameOf(person, shared.me) : 'The other one';
  };
  const otherName = nameFor(news?.people.find((p) => p.id !== me)?.id ?? '');
  const problem =
    camera.state !== 'ready'
      ? 'Turn on your camera first.'
      : cutout.state === 'loading'
        ? 'Getting the background ready…'
        : isLinked(shared)
          ? ''
          : `Waiting for ${otherName} to connect.`;
  const askRetake = (index: number) => play({ type: 'retakeOne', round: booth?.round, index });
  const retake = booth?.retake;
  const strips = { photos, picks: shownPicks, layout, frame, caption, note, onRetake, onLeave };
  const reactions = {
    reactionBar: !over && <ReactionBar shared={shared} />,
    reactionLayer: <ReactionLayer shared={shared} />,
  };
  const live = { shared, camera, cutout, onLeave };
  return (
    <>
      {!screen && (
        <div className="page">
          <TopBar title="Photobooth" onBack={onLeave} />
        </div>
      )}
      {screen === 'layout' && (
        <ChooseLayout
          title={title}
          strip={strip}
          frame={frame}
          caption={caption}
          onStrip={setStrip}
          onUp={up}
          onDown={down}
          onLeave={onLeave}
        />
      )}
      {screen === 'lobby' && (
        <Lobby
          {...live}
          title={title}
          booth={booth}
          scene={scene}
          onScene={changeScene}
          notice={notice}
          onReady={sayReady}
          onUp={up}
        />
      )}
      {screen === 'shoot' && (again ?? start) && (
        <Shoot
          {...live}
          start={(again ?? start)!}
          onDone={finishShoot}
          onClip={setClip}
          onStop={stopShoot}
          onTaken={noteTaken}
        />
      )}
      {screen === 'pick' && (
        <Pick
          {...strips}
          {...reactions}
          halves={booth?.halves ?? []}
          nameOf={nameFor}
          onLayout={({ id }) => (book.hasMarks && id !== book.sheet ? setOtherLayout(id) : chooseLayout(id))}
          onPick={(next) => choose(next, strip.layout)}
          onDone={() => go('down', 'result')}
          onRetakeOne={over || problem || retake ? undefined : askRetake}
          noRetake={problem}
        />
      )}
      {screen === 'result' && (
        <Result
          {...strips}
          filter={style.filter}
          book={book}
          canDraw={over || !shared.lost}
          clip={clip}
          {...reactions}
          line={style.line}
          lineIsTheirs={style.lineBy !== shared.me}
          onStyle={changeStyle}
          onBack={() => go('up', 'pick')}
        />
      )}
      {retake && !over && screen && screen !== 'shoot' && (
        <RetakeToast
          retake={retake}
          me={me}
          other={otherName}
          problem={retake.by === me ? '' : problem}
          onYes={() => askRetake(retake.index)}
          onNo={() => retaking.withdraw(booth.round, booth.retake!.index)}
        />
      )}
      {otherLayout && screen === 'pick' && (
        <LeaveToast
          title="Change the layout?"
          text="What you’ve both drawn on the strip will be lost."
          action="Change it"
          stay="Keep it"
          onStay={keepLayout}
          onLeave={() => {
            keepLayout();
            chooseLayout(otherLayout);
          }}
        />
      )}
      {asking && (
        <LeaveToast
          title="Go back to the space?"
          text={over ? PHOTOS_LOST : 'You’ll both go back, and photos you haven’t downloaded will be lost.'}
          action="Go back"
          onStay={stay}
          onLeave={leave}
        />
      )}
    </>
  );
}
