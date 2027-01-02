import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Options } from './Options';
import { StartScreen } from './StartScreen';

const draw = (stopped = false) =>
  renderToString(
    <StartScreen
      status={stopped ? 'Paused until Leo is back' : 'How big a board?'}
      stopped={stopped}
      picture={<svg />}
      how="Get four in a row."
      onStart={() => undefined}
      beside={<button type="button">Saved cards</button>}
    >
      <Options
        title="Board"
        items={[
          { id: 0, name: 'Default', about: '7 across, 6 up' },
          { id: 1, name: 'Bigger', about: '8 across, 7 up' },
        ]}
        now={1}
        onPick={() => undefined}
      />
    </StartScreen>,
  );

it('has the options, the picture, how it works and what starts it', () => {
  const page = draw();
  for (const words of ['How big a board?', 'Get four in a row.', 'Start', 'Saved cards', 'Hide', 'Default'])
    expect(page).toContain(words);
  expect(page.match(/aria-pressed="true"[^]*?<strong>(\w+)/)?.[1]).toBe('Bigger');
  expect(page).not.toMatch(/<fieldset[^>]*disabled/);
});
it('can’t be pressed while it’s paused, and says why', () => {
  expect(draw(true)).toMatch(/<fieldset[^>]*disabled/);
  expect(draw(true)).toContain('Paused until Leo is back');
});
