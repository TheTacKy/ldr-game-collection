import { EXAMPLE_SLOTS } from '../components/Friends';
import { Strip } from '../components/Strip';
import { TopBar } from '../components/TopBar';
import { formatDate, FRAMES } from '../lib/strip';

export function Home({ onStart }: { onStart: () => void }) {
  return (
    <div className="page home">
      <TopBar />
      <main className="home-main">
        <div className="home-pitch">
          <h1>Take a photo strip together, even when you’re apart.</h1>
          <button type="button" className="button primary big" onClick={onStart}>Start photobooth</button>
        </div>
        <div className="home-strip" role="img" aria-label="Example photo strip: two friends in four poses">
          <Strip slots={EXAMPLE_SLOTS} frame={FRAMES[0]!} caption={formatDate(new Date())} />
        </div>
      </main>
      <ol className="steps"><li>Start</li><li>Take six photos</li><li>Pick four</li></ol>
    </div>
  );
}
