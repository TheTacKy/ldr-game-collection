import { EXAMPLE_SLOTS } from '../games/photobooth/strip/Friends';
import { Strip } from '../games/photobooth/strip/Strip';
import { TopBar } from '../../shared/ui/TopBar';
import { CLASSIC } from '../games/photobooth/strip/layouts';
import { FRAMES, stripCaption } from '../games/photobooth/strip/stripPicture';

export function Home({ onStart }: { onStart: () => void }) {
  return (
    <div className="page home">
      <TopBar />
      <main className="home-main">
        <div className="home-pitch">
          <h1>An evening together, even when you’re apart.</h1>
          <button type="button" className="button primary big" onClick={onStart}>
            Create a room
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
    </div>
  );
}
