import { useEffect, useRef } from 'react';
import { GameFrame } from '../frame/GameFrame';
import { playersOf } from '../frame/players';
import { useGame } from '../frame/useGame';
import { useQuizSounds } from '../gameSounds';
import { PackPicker } from '../packs/PackPicker';
import type { GameProps } from '../screens';
import { Options } from '../start/Options';
import { QuizPicture } from '../start/pictures/QuizPicture';
import { Answering } from './Answering';
import { Answers } from './Answers';
import { Ending } from './Ending';
import type { QuizState, Say } from './state';
import './quiz.css';

const LENGTHS = [
  { id: 'quick', name: 'Quick', about: '6 questions, no typing' },
  { id: 'usual', name: 'Usual', about: '10 questions' },
  { id: 'long', name: 'Long', about: '16 questions' },
];

export function Quiz({ shared, camera, onLeave }: GameProps) {
  const state = useGame<QuizState>(shared);
  const { me, news, play } = shared;
  const { other, theirName, looks } = playersOf(news?.people ?? [], me);
  const question = useRef<HTMLHeadingElement>(null);
  useQuizSounds(state);
  // The button that was pressed has gone, so the keyboard goes on from the question.
  useEffect(() => {
    if (document.activeElement === document.body) question.current?.focus();
  }, [state?.turn, state?.phase]);

  const frame = { shared, camera, onLeave, title: 'How well do you know me' };
  if (!state) return <GameFrame {...frame} status="" busy={false} children={null} />;

  const { phase, choice, turn, index, total, kind, text, subject, pack, mine } = state;
  const say: Say = (type, more) => play({ type, turn, ...more });
  const asking = phase !== 'choose' && phase !== 'over';
  const status =
    phase === 'choose'
      ? 'How long have you got?'
      : phase === 'over'
        ? 'That’s all of them'
        : kind === 'likely'
          ? 'Who’s more likely to…'
          : `This one’s about ${subject === me ? 'you' : theirName}`;
  return (
    <GameFrame
      {...frame}
      status={status}
      start={
        phase === 'choose' && {
          picture: <QuizPicture looks={looks} />,
          how: 'One of you answers for real while the other guesses. Then you swap.',
          onStart: () => play({ type: 'begin', length: state.length, picked: choice.picked }),
        }
      }
      busy={asking && (index > 0 || phase !== 'answer' || mine !== null)}
      aside={
        asking && (
          <p className="game-note">
            {pack} · {index + 1} of {total}
          </p>
        )
      }
    >
      {phase === 'choose' && (
        <PackPicker choice={choice} play={play}>
          <Options
            title="How long"
            items={LENGTHS}
            now={state.length}
            onPick={(length) => play({ type: 'set', length })}
          />
        </PackPicker>
      )}
      {asking && (
        <div className="game-card quiz-card">
          <h2 className="game-question" ref={question} tabIndex={-1}>
            {kind === 'likely' ? `…${text}?` : text}
          </h2>
          {state.worth === 2 && <p className="quiz-double">This one counts double</p>}
          {phase === 'answer' ? (
            <Answering key={turn} state={state} say={say} me={me} other={other} listen={shared.listen} />
          ) : (
            <Answers state={state} say={say} me={me} theirName={theirName} />
          )}
        </div>
      )}
      {phase === 'over' && <Ending state={state} say={say} me={me} theirName={theirName} />}
    </GameFrame>
  );
}
