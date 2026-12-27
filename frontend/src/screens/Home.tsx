import { EXAMPLE_SLOTS } from '../components/Friends';
import { StepButton } from '../components/StepButton';
import { Strip } from '../components/Strip';
import { TopBar } from '../components/TopBar';
import { CLASSIC } from '../lib/layouts';
import { FRAMES, stripCaption } from '../lib/strip';

export function Home({ onStart }: { onStart: () => void }) {
  return (
    <div className="page home">
      <TopBar />
      <main className="home-main">
        <div className="home-pitch">
          <h1>Take a photo strip together, even when you’re apart.</h1>
          <button type="button" className="button primary big" onClick={onStart}>
            Start photobooth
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
      <StepButton direction="down" onStep={onStart} />
    </div>
  );
}
