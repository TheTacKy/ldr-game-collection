import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import { useMemorySounds } from '../gameSounds';
import type { GameProps } from '../screens';
import { Board } from './Board';
import { CardFace } from './Card';
import { Foot } from './Foot';
import { Setup, setup } from './Setup';
import type { MemoryState } from './state';

const misses = (n: number) => (n === 1 ? '1 miss' : `${n || 'no'} misses`);

export function MemoryMatch({ shared, camera, onLeave }: GameProps) {
  const state = useGame<MemoryState>(shared);
  const { me, play, news } = shared;
  const people = news?.people ?? [];
  const { who, theirName, seatOf } = playersOf(people, me);
  useMemorySounds(state);
  const frame = { shared, camera, onLeave, title: 'Memory match' };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, step, choice, size, way, pairs, target, cards, up, last, turn, mine, theyKept, kept, fit } = state;
  const team = way === 'together',
    started = phase !== 'choose';
  const pairsOf = (id: string) => cards.filter((c) => c.by === id).length / 2;
  const [ours, theirs] = [pairsOf(me), pairs - pairsOf(me)];
  const face = (i: number | undefined) => (i === undefined ? null : cards[i]?.face);

  const playing = () => {
    if (up.length === 2) return 'Not a pair. Have a good look';
    if (up.length === 1) {
      const find = face(up[0])?.twin ? 'the other one' : 'what goes with it';
      return turn === me ? `Now find ${find}` : `${theirName} is looking for ${find}`;
    }
    if (team) return turn === me ? 'You turn the first card' : `${theirName} turns the first card`;
    return turn === me ? 'Your turn' : `${theirName}’s turn`;
  };
  const result = team
    ? state.misses < target
      ? `You did it, with ${misses(state.misses)}!`
      : `You found them all, with ${misses(state.misses)}`
    : ours === theirs
      ? 'You found the same number of pairs'
      : `${ours > theirs ? 'You' : theirName} found the most pairs`;
  const status = {
    choose: 'What should be on the cards?',
    play: playing(),
    keep: mine === null ? 'Pick a card to keep' : `Waiting for ${theirName} to pick…`,
    over: result,
  }[phase];
  const lit = state.hinted.map((i) => i + 1).join(' and ');
  const said =
    phase !== 'play'
      ? ''
      : last.length
        ? `A pair: ${last.map((i) => face(i)?.name).join(' and ')}.`
        : up.map((i) => `Card ${i + 1} is ${face(i)?.name}.`).join(' ') +
          (lit && ` Cards ${lit} are lit. One of them goes with it.`);
  const seen = () => play({ type: 'seen', step });

  return (
    <GameFrame
      {...frame}
      status={status}
      start={phase === 'choose' && setup(state, play)}
      busy={phase === 'keep' || (phase === 'play' && (up.length > 0 || cards.some((c) => c.by)))}
      aside={
        started &&
        (team ? (
          <p className="memory-count">
            {cards.filter((c) => c.by).length / 2} of {pairs} pairs · {misses(state.misses)}
            {phase === 'play' && `, stay under ${target}`}
          </p>
        ) : (
          <ul className="four-key" aria-label="Pairs found">
            {people.map((p) => (
              <li key={p.id}>
                <span className="memory-mark" data-seat={seatOf(p.id)} aria-hidden="true" />
                {who(p.id)}: {pairsOf(p.id)}
              </li>
            ))}
          </ul>
        ))
      }
    >
      <p className="sr-only" role="log">
        {said}
      </p>
      {phase === 'choose' && <Setup state={state} play={play} />}
      {(phase === 'play' || phase === 'keep') && (
        <Board
          {...{ state, me, seatOf }}
          nameOf={(id) => (id === me ? 'you' : theirName)}
          onPick={(card) => play({ type: phase === 'keep' ? 'keep' : 'turn', step, card })}
          onSeen={seen}
        />
      )}
      {phase === 'play' && (
        <Foot {...{ state, me, theirName }} onHint={() => play({ type: 'hint', step })} onSeen={seen} />
      )}
      {phase === 'keep' && (
        <p className="game-note memory-foot" role="status">
          {theyKept
            ? `${theirName} has picked. You’ll see it once you have too.`
            : 'It’s a secret until you’ve both picked.'}
        </p>
      )}
      {phase === 'over' && (
        <>
          <ul className="memory-kept">
            {kept.map(({ id, face }) => (
              <li key={id}>
                <p>{id === me ? 'You' : theirName} kept</p>
                <div className="memory-card" data-up>
                  <CardFace face={face} />
                </div>
              </li>
            ))}
          </ul>
          {fit && (
            <p className="memory-fit">
              {fit === 'same' ? 'The same one! Great minds.' : 'Those two belong together. So do you.'}
            </p>
          )}
          <div className="actions">
            <button type="button" className="button" onClick={() => play({ type: 'change', step })}>
              Change
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => play({ type: 'begin', step, size, way, picked: choice.picked })}
            >
              Play again
            </button>
          </div>
        </>
      )}
    </GameFrame>
  );
}
