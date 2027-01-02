import { useEffect, useRef, useState } from 'react';
import { keyTaken } from '../../../shared/lib/keys';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import { useFourSounds } from '../gameSounds';
import type { GameProps } from '../screens';
import { Options } from '../start/Options';
import { FourPicture } from '../start/pictures/FourPicture';
import { BOARDS, columnForKey, describeColumn, landing } from './board';

interface State {
  phase: 'choose' | 'play';
  /** Which board, by its number. */
  size: number;
  columns: number;
  rows: number;
  /** Whose piece is in each place, row by row from the top. */
  board: (string | null)[];
  moves: number;
  last: number | null;
  line: number[];
  winner: string | null;
  turn: string;
  full: boolean;
  asking: string | null;
  canAsk: boolean;
}

export function FourInARow({ shared, camera, onLeave }: GameProps) {
  const state = useGame<State>(shared);
  const { me, play, news } = shared;
  const { who, theirName, seatOf, paused } = playersOf(news?.people ?? [], me);
  const grid = useRef<HTMLDivElement>(null);
  // Whether the last change took a piece out, so that the one before doesn't fall again.
  const [seen, setSeen] = useState({ moves: 0, back: false });
  if (state && state.moves !== seen.moves) setSeen({ moves: state.moves, back: state.moves < seen.moves });
  useFourSounds(state, seen.back);

  const over = !!state && (!!state.winner || state.full);
  const mine = state?.phase === 'play' && state.turn === me && !over && !state.asking && !paused && !shared.lost;
  const drop = (column: number) => {
    if (mine && landing(state.board, column, state.columns, state.rows) >= 0)
      play({ type: 'drop', column, move: state.moves });
  };

  useEffect(() => {
    if (state?.phase !== 'play') return;
    // From anywhere on the page, except where the key is for something else.
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as Element;
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || keyTaken(e.key, target)) return;
      const buttons = [...(grid.current?.querySelectorAll('button') ?? [])];
      const from = buttons.indexOf(target as HTMLButtonElement);
      const column = columnForKey(e.key, from < 0 ? null : from, state.columns);
      if (column === null) return;
      e.preventDefault();
      if (e.key.startsWith('Arrow')) buttons[column]?.focus();
      else drop(column);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!state)
    return <GameFrame {...{ shared, camera, onLeave }} title="Four in a row" status="" busy={false} children={null} />;

  if (state.phase === 'choose')
    return (
      <GameFrame
        {...{ shared, camera, onLeave }}
        title="Four in a row"
        status="How big a board?"
        busy={false}
        start={{
          picture: <FourPicture />,
          how: 'Take turns to drop a piece. First to get four in a row wins.',
          onStart: () => play({ type: 'begin', board: state.size }),
        }}
      >
        <Options title="Board" items={BOARDS} now={state.size} onPick={(board) => play({ type: 'size', board })} />
      </GameFrame>
    );

  const { columns, rows, board, moves, last, line, winner, turn, full, asking, canAsk } = state;
  const played =
    last === null || over
      ? ''
      : seen.back
        ? 'That move was taken back.'
        : `${who(board[last]!)} played column ${(last % columns) + 1}. `;
  const status = asking
    ? asking === me
      ? `Waiting for ${theirName} to answer`
      : `${theirName} would like that move back`
    : winner
      ? `${who(winner)} got four in a row`
      : full
        ? 'The board is full. It’s a draw'
        : turn === me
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
      <div className="four-play">
        <div className="four-stage">
          <div
            ref={grid}
            className="four-board"
            data-over={over || undefined}
            style={{ '--columns': columns, '--rows': rows } as React.CSSProperties}
          >
            {Array.from({ length: columns }, (_, column) => {
              const land = mine ? landing(board, column, columns, rows) : -1;
              return (
                <button
                  key={column}
                  type="button"
                  className="four-column"
                  aria-label={describeColumn(board, column, who, columns, rows)}
                  // Not `disabled`, so that keyboard focus stays where it is between turns.
                  aria-disabled={land < 0}
                  onClick={() => drop(column)}
                >
                  <span className="four-above">
                    {land >= 0 && <span className="piece" data-seat={seatOf(me)} data-waiting />}
                  </span>
                  <span className="four-holes">
                    {Array.from({ length: rows }, (_, row) => {
                      const cell = row * columns + column,
                        owner = board[cell];
                      return (
                        <span key={row} className="four-hole">
                          {owner && (
                            <span
                              className="piece"
                              data-seat={seatOf(owner)}
                              data-last={cell === last || undefined}
                              data-new={(cell === last && !seen.back) || undefined}
                              data-won={line.includes(cell) || undefined}
                              style={{ '--drop': row + 1 } as React.CSSProperties}
                            />
                          )}
                          {cell === land && <span key="ghost" className="piece" data-seat={seatOf(me)} data-ghost />}
                        </span>
                      );
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="four-side">
          {/* Always the same height, so that a second click can't land on a button that has moved up. */}
          <div className="four-actions">
            {asking && asking !== me && (
              <>
                {[true, false].map((yes) => (
                  <button
                    key={String(yes)}
                    type="button"
                    className={yes ? 'button primary' : 'button'}
                    onClick={() => play({ type: 'answerBack', yes, move: moves })}
                  >
                    {yes ? 'Let them' : 'Keep it'}
                  </button>
                ))}
              </>
            )}
            {!asking && over && (
              <button type="button" className="button primary" onClick={() => play({ type: 'again' })}>
                Play again
              </button>
            )}
            {!asking && (over || moves === 0) && (
              <button type="button" className="button" onClick={() => play({ type: 'change', move: moves })}>
                Change the board
              </button>
            )}
            {!asking && canAsk && (
              <button type="button" className="button" onClick={() => play({ type: 'askBack', move: moves })}>
                Ask to take it back
              </button>
            )}
          </div>
        </div>
      </div>
    </GameFrame>
  );
}
