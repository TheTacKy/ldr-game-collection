import { useState } from 'react';
import type { AccountStep } from '../account/AccountDialog';
import { Logo } from '../../shared/ui/Logo';
import { AccountNote } from './AccountNote';
import { Privacy } from './Privacy';
import { EXAMPLE_SLOTS } from '../games/photobooth/strip/Friends';
import { Strip } from '../games/photobooth/strip/Strip';
import { CLASSIC } from '../games/photobooth/strip/layouts';
import { FRAMES, stripCaption } from '../games/photobooth/strip/stripPicture';

interface Props {
  onStart: () => void;
  /** Who is signed in. */
  username?: string;
  /** Missing where there are no accounts. */
  onAccount?: (step: AccountStep) => void;
}

export function Home({ onStart, username, onAccount }: Props) {
  const [reading, setReading] = useState(false);
  return (
    <div className="page home">
      <header className="topbar">
        <Logo />
        {onAccount &&
          (username ? (
            <button type="button" className="button small" onClick={() => onAccount('mine')}>
              {username}
            </button>
          ) : (
            <>
              <AccountNote />
              <button type="button" className="button small" onClick={() => onAccount('in')}>
                Sign in
              </button>
              <button type="button" className="button primary small" onClick={() => onAccount('up')}>
                Sign up
              </button>
            </>
          ))}
      </header>
      <main className="home-main">
        <div className="home-pitch">
          <h1>An evening together, even when you’re apart.</h1>
          <button type="button" className="button primary big" onClick={onStart}>
            Create a room
          </button>
          <p className="only-small">Best on a laptop. The games need more room than a phone has.</p>
          <button type="button" className="text-button" onClick={() => setReading(true)}>
            Privacy
          </button>
        </div>
        <div className="home-strip" role="img" aria-label="Example photo strip: two friends in four poses">
          <Strip
            layout={CLASSIC}
            slots={EXAMPLE_SLOTS}
            frame={FRAMES[0]!}
            caption={stripCaption(undefined, { title: false, date: true })}
          />
        </div>
      </main>
      {reading && <Privacy accounts={!!onAccount} onClose={() => setReading(false)} />}
    </div>
  );
}
