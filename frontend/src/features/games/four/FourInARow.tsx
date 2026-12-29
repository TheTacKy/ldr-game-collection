import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import type { GameProps } from '../screens';
import { COLUMNS, describeColumn, ROWS } from './board';

interface State {
  /** Whose piece is in each place, row by row from the top. */
  board: (string | null)[];
  moves: number;
  last: number | null;
  line: number[];
  winner: string | null;
  turn: string;
  full: boolean;
}

export function FourInARow({ shared, camera, onLeave }: GameProps) {
  const state = useGame<State>(shared);
  const { me, play, news } = shared;
  const { who, theirName, seatOf } = playersOf(news?.people ?? [], me);
  if (!state)
    return <GameFrame {...{ shared, camera, onLeave }} title="Four in a row" status="" busy={false} children={null} />;

  const { board, moves, last, line, winner, turn, full } = state;
  const over = !!winner || full;
  const mine = turn === me && !over;
  const played =
    last === null || over ? '' : `${who(last === null ? '' : board[last]!)} played column ${(last % COLUMNS) + 1}. `;
  const status = winner
    ? `${who(winner)} got four in a row`
    : full
      ? 'The board is full. It’s a draw'
      : mine
        ? 'Your turn'
        : `${theirName}’s turn`;
  return (
    <GameFrame
      {...{ shared, camera, onLeave }}
      title="Four in a row"
      status={status}
      busy={moves > 0 && !over}
      aside={
        <ul className="four-key" aria-label="Pieces">
          {news?.people.map((p) => (
            <li key={p.id}>
              <span className="piece" data-seat={seatOf(p.id)} aria-hidden="true" />
              {who(p.id)}
            </li>
          ))}
        </ul>
      }
    >
      <p className="sr-only" role="log">
        {played}
      </p>
      <div className="four-board" data-over={over || undefined}>
        {Array.from({ length: COLUMNS }, (_, column) => (
          <button
            key={column}
            type="button"
            className="four-column"
            aria-label={describeColumn(board, column, who)}
            // Not `disabled`, so that keyboard focus stays where it is between turns.
            aria-disabled={!mine || !!board[column]}
            onClick={() => mine && play({ type: 'drop', column, move: moves })}
          >
            {Array.from({ length: ROWS }, (_, row) => {
              const cell = row * COLUMNS + column,
                owner = board[cell];
              return (
                <span key={row} className="four-hole">
                  {owner && (
                    <span
                      className="piece"
                      data-seat={seatOf(owner)}
                      data-new={cell === last || undefined}
                      data-won={line.includes(cell) || undefined}
                      style={{ '--drop': row + 1 } as React.CSSProperties}
                    />
                  )}
                </span>
              );
            })}
          </button>
        ))}
      </div>
      {over && (
        <button type="button" className="button primary" onClick={() => play({ type: 'again' })}>
          Play again
        </button>
      )}
    </GameFrame>
  );
}
