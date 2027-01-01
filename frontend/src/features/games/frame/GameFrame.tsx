import { useCallback, useState, type ReactNode } from 'react';
import { LeaveToast } from '../../../shared/ui/LeaveToast';
import { TopBar } from '../../../shared/ui/TopBar';
import { ReactionBar } from '../../reactions/ReactionBar';
import { PersonTile } from '../../room/PersonTile';
import type { GameProps } from '../screens';
import { playersOf } from './players';

interface Props extends Pick<GameProps, 'shared' | 'camera' | 'onLeave'> {
  title: string;
  /** What's happening now, in a few words. Read out whenever it changes. */
  status: string;
  /** Shown beside the status, like a clock. */
  aside?: ReactNode;
  /** Shown under the cameras. */
  underCameras?: ReactNode;
  /** There's something to lose by going back, so ask first. */
  busy: boolean;
  /** What else would be lost, as a sentence in that question. */
  atStake?: string;
  /** Another question, in the place of that one. */
  question?: ReactNode;
  /** There's only something to look at, so its buttons work while it's paused. It switches off any that can't. */
  looking?: boolean;
  /** The other person has gone for good. */
  over?: boolean;
  children: ReactNode;
}

/** Around every game except the photobooth: both people, what's happening, and the way back. */
export function GameFrame(props: Props) {
  const {
    shared,
    camera,
    onLeave,
    title,
    status,
    aside,
    underCameras,
    busy,
    atStake,
    question,
    looking,
    over,
    children,
  } = props;
  const [asking, setAsking] = useState(false);
  const stay = useCallback(() => setAsking(false), []);
  const { paused, other } = playersOf(shared.news?.people ?? [], shared.me);
  const stopped = !over && (paused || shared.lost);
  return (
    <div className="page game">
      <TopBar mediaOnVideo title={title} onBack={() => (busy ? setAsking(true) : onLeave())} />
      <main className="game-main">
        <h1 className="sr-only">{title}</h1>
        <div className="game-table">
          <div className="game-head">
            <p className="game-status" role="status">
              {stopped ? (shared.lost ? 'Paused while you reconnect' : `Paused until ${other?.name} is back`) : status}
            </p>
            {aside}
          </div>
          {/* Nothing can be pressed while it's paused, because the server wouldn't take it. */}
          <fieldset className="game-play" disabled={stopped && !looking}>
            {children}
          </fieldset>
        </div>
        <aside className="game-people" aria-label="Cameras">
          <PersonTile shared={shared} camera={camera} who="other" />
          <PersonTile shared={shared} camera={camera} who="me" controls />
          {!over && <ReactionBar shared={shared} />}
          {underCameras}
        </aside>
      </main>
      {!asking && question}
      {asking && (
        <LeaveToast
          title="Go back to the space?"
          text={over ? (atStake ?? '') : `You’ll both go back, and this game will end.${atStake ? ` ${atStake}` : ''}`}
          action="Go back"
          onStay={stay}
          onLeave={onLeave}
        />
      )}
    </div>
  );
}
