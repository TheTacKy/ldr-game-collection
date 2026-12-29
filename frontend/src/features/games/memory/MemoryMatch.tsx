import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';

interface State {
  phase: 'choose' | 'play' | 'over';
  kind: 'pictures' | 'words' | null;
  /** A face is null while it's down. The server doesn't tell us what it is. */
  cards: { face: { show: string; name: string } | null; by: string | null }[];
  up: number[];
  turn: string;
}

export function MemoryMatch({ shared, camera, onLeave }: GameProps) {
  const state = useGame<State>(shared);
  const { me, play, news } = shared;
  const people = news?.people ?? [];
  const { who, theirName, seatOf } = playersOf(people, me);
  const { phase, kind, cards, up, turn } = state ?? { phase: null, kind: null, cards: [], up: [], turn: '' };
  const pairsOf = (id: string) => cards.filter((c) => c.by === id).length / 2;
  const counts = people.map((p) => pairsOf(p.id));
  const most = people.find((p) => pairsOf(p.id) === Math.max(...counts));
  const status =
    phase === 'choose'
      ? 'What should be on the cards?'
      : phase === 'over'
        ? counts[0] === counts[1]
          ? 'You found the same number of pairs'
          : `${who(most?.id ?? '')} found the most pairs`
        : up.length === 2
          ? 'Not a pair. Have a good look'
          : turn === me
            ? up.length
              ? 'Now find its pair'
              : 'Your turn'
            : `${theirName}’s turn`;
  return (
    <GameFrame
      {...{ shared, camera, onLeave }}
      title="Memory match"
      status={state ? status : ''}
      busy={phase === 'play' && (up.length > 0 || cards.some((c) => c.by))}
      aside={
        phase !== 'choose' && (
          <ul className="four-key" aria-label="Pairs found">
            {people.map((p, i) => (
              <li key={p.id}>
                <span className="memory-mark" data-seat={i} aria-hidden="true" />
                {who(p.id)}: {counts[i]}
              </li>
            ))}
          </ul>
        )
      }
    >
      {phase === 'choose' && (
        <div className="game-card">
          <p className="game-question">Pictures or words?</p>
          <div className="actions">
            <button type="button" className="button big" onClick={() => play({ type: 'choose', kind: 'pictures' })}>
              Pictures
            </button>
            <button type="button" className="button big" onClick={() => play({ type: 'choose', kind: 'words' })}>
              Words
            </button>
          </div>
          <p className="game-note">Turn over two cards. If they match, you keep the pair and go again.</p>
        </div>
      )}
      {cards.length > 0 && (
        <ol className="memory-board" data-over={phase === 'over' || undefined}>
          {cards.map(({ face, by }, i) => (
            <li key={i}>
              <button
                type="button"
                className="memory-card"
                data-up={!!face || undefined}
                data-kind={kind}
                aria-label={`Card ${i + 1}, ${face ? face.name : 'face down'}${by ? `, found by ${by === me ? 'you' : theirName}` : ''}`}
                aria-disabled={turn !== me || !!face || up.length === 2}
                onClick={() => turn === me && !face && up.length < 2 && play({ type: 'turn', card: i })}
              >
                {face && <span className="memory-face">{face.show}</span>}
                {by && <span className="memory-mark" data-seat={seatOf(by)} />}
              </button>
            </li>
          ))}
        </ol>
      )}
      {phase === 'over' && (
        <button type="button" className="button primary" onClick={() => play({ type: 'again' })}>
          Play again
        </button>
      )}
    </GameFrame>
  );
}
