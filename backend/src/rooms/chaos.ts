import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES, type Section } from '../games/list.js';
import { STARTERS } from './look.js';
import { AWAY_MS, REACTIONS, Room, type Line } from './room.js';

/** The same "random" numbers every time, so that a failure can be repeated. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const JUNK = [
  null,
  undefined,
  -1,
  0,
  '0',
  1.5,
  NaN,
  1e99,
  '',
  'length',
  '__proto__',
  'constructor',
  [],
  {},
  [[]],
  true,
];
const NOTE = 'Only for you';
const TOOLS = ['brush', 'eraser', 'fill', 'line', 'box', 'oval', 'solidBox', 'solidOval'];
/** What each game's buttons send. */
const TURNS = 'pack set begin start swap hint got oops pass encore again';
const TYPES: Record<string, string> = {
  cards: 'pack begin take side next keep skip bring change last finish finish resume dig unskip note writing writing',
  four: 'size begin drop drop drop again change askBack answerBack',
  memory: 'pack set begin turn turn turn turn seen hint keep change',
  quiz: 'pack set begin answer answer answer typing mark next again change skip',
  charades: `${TURNS} replays`,
  drawing: `${TURNS} stroke stroke more undo redo clear done done`,
  photobooth:
    'ready ready ready ready strip scene pack prompts timer clip frame filter line stop picks stroke more undo redo clear retakeOne retakeOne retakeOne retakeOne retakeNo retakeDone retakeDone retakeDone retakeDone',
};
const WAYS: Record<string, string[]> = {
  memory: ['turns', 'together'],
  charades: ['speed', 'casual', 'each'],
  drawing: ['speed', 'casual', 'both', 'finish'],
};

/** Two people who press everything, out of order, while their connections come and go. */
function play(id: string, seed: number, steps: number) {
  const random = seeded(seed);
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
  let time = 0,
    plans: { at: number; run: () => void }[] = [];
  const room = new Room(
    'code',
    'Friday',
    () => time,
    (ms, run) => {
      const plan = { at: time + ms, run };
      plans.push(plan);
      return () => void (plans = plans.filter((p) => p !== plan));
    },
  );
  const people = ['Maya', 'Leo'].map((name) => {
    const { you, key } = room.enter({ name, look: STARTERS.bun! });
    return { id: you, person: room.find(key)!, line: null as Line | null, state: null as any, visit: 0 };
  });
  type Someone = (typeof people)[number];
  const connect = (p: Someone) => {
    p.line = {
      close: () => undefined,
      send(message: any) {
        const size = JSON.stringify(message).length;
        assert.ok(size < 1024 * 1024, `${size} characters is too much to send`);
        if (message.type === 'react') assert.ok(REACTIONS.includes(message.kind), 'a bad reaction was passed on');
        if (message.type === 'room') {
          p.visit = message.game?.visit ?? 0;
          assert.ok(!message.game || !message.notes.length, 'a note came before they were back');
        } else assert.ok(!JSON.stringify(message).includes(NOTE), 'a note was given away');
        if (message.message?.type === 'typing')
          assert.deepEqual(Object.keys(message.message), ['type', 'turn'], 'typing said more than that');
        if (message.type !== 'play' || !['state', 'booth'].includes(message.message.type)) return;
        p.state = structuredClone(message.message);
        check(p);
      },
    };
    room.connect(p.person, p.line);
    ask(p);
  };
  // As the website does whenever a game opens or a connection is new.
  const ask = (p: Someone) => room.receive(p.person, p.line!, { type: 'state', visit: p.visit });
  const check = ({ id: me, state }: Someone) => {
    const known = (who: unknown) => who === null || people.some((p) => p.id === who);
    if ('performer' in state) {
      assert.ok(known(state.performer));
      if (state.performer !== me)
        assert.deepEqual([state.prompt, state.offer], [null, []], 'whoever guesses was told the answer');
      assert.ok(state.left >= 0);
      assert.equal(state.oopsPrompt !== null, state.canOops);
      if (state.canOops) assert.ok(state.scores[me] > 0, 'the wrong person may take it back');
      assert.equal(
        people.reduce((sum, p) => sum + state.scores[p.id], 0),
        state.score,
      );
      assert.ok(state.phase === 'play' || state.endsAt === null, 'the clock runs between prompts');
    }
    if (id === 'charades') {
      const { mine, both, theyAsked, hear, waiting } = state.replays;
      assert.equal(both, mine && theyAsked, 'replays without a yes from both');
      assert.ok(typeof hear === 'boolean' && typeof waiting === 'boolean');
    }
    if (id === 'memory') {
      state.cards.forEach((card: any, i: number) => {
        assert.equal(!!card.face, !!card.by || state.up.includes(i), 'a face shows that shouldn’t');
        assert.ok(known(card.by));
      });
      assert.ok(state.up.every((card: unknown) => Number.isInteger(card)));
      assert.ok(state.seen.every(known) && (state.up.length === 2 || !state.seen.length));
      assert.ok([0, 2].includes(state.hinted.length) && state.hinted.every((i: number) => !state.cards[i].face));
      assert.ok(state.phase === 'over' || !state.kept.length, 'a kept card was given away');
    }
    if (id === 'cards') {
      assert.ok(known(state.picker) && state.saved <= 10);
      assert.ok(state.mine !== null || state.theirs === null, 'a side was given away');
      assert.ok(state.cards.filter((card: any) => card.wild).length <= 1, 'two wildcards at once');
      assert.ok(state.theirWriting === false || (state.phase === 'over' && !state.theirNote), 'nobody is writing');
      assert.ok(state.dug === null || (known(state.dug) && state.dug !== state.picker));
    }
    if (id === 'four') {
      const [a, b] = people.map((p) => state.board.filter((owner: string) => owner === p.id).length);
      assert.ok(Math.abs(a! - b!) <= 1 && a! + b! === state.moves);
      assert.equal(state.board.length, state.columns * state.rows);
      assert.ok(known(state.asking) && !(state.asking && state.canAsk));
    }
    if (id === 'photobooth') {
      assert.ok(state.taken || !state.halves.length, 'a secret cue was given away');
      assert.ok(!state.retake || (state.taken && known(state.retake.by) && Number.isInteger(state.retake.index)));
      assert.ok(state.set <= state.round && [3, 5, 10].includes(state.timer) && typeof state.clip === 'boolean');
      assert.ok(['none', 'mono', 'pastel'].includes(state.filter));
      for (const { strokes, undone } of Object.values<any>(state.doodles))
        for (const { tool, points } of [...strokes, ...undone]) {
          assert.ok(['brush', 'eraser', 'clear'].includes(tool), 'a wrong tool was kept');
          assert.ok(
            points.every((n: number, i: number) => i % 2 || n <= 1000),
            'a mark is beside the strip',
          );
        }
    }
    if (id === 'quiz') {
      const mayLook = state.phase === 'reveal' || (state.phase === 'mark' && state.subject === me);
      assert.ok(mayLook || state.answers === null, 'an answer was given away');
      assert.ok(state.phase === 'over' || !state.both.length, 'the list at the end came early');
    }
    if (id === 'drawing' && state.strokes)
      for (const s of [...state.strokes, ...state.undone])
        assert.ok(s.tool === 'clear' || (TOOLS.includes(s.tool) && s.points.length), 'a bad stroke was kept');
    if (id === 'drawing' && state.pressed) {
      assert.ok(
        state.phase === 'show' || state.phase === 'over' || !state.drawings,
        'the other drawing was sent early',
      );
      assert.ok(['draw', 'squiggle'].includes(state.phase) || state.endsAt === null, 'the clock runs between drawings');
    }
  };
  const message = (p: Someone): Record<string, unknown> => {
    const s = p.state ?? {};
    const or = (fine: unknown) => (random() < 0.12 ? pick(JUNK) : fine);
    const whole = (n: number) => Math.floor(random() * n);
    // Cards nobody has found yet, or a board would hardly ever be finished.
    const hidden = [...(s.cards ?? []).keys()].filter((i) => !s.cards[i].by);
    return {
      type: or(pick(TYPES[id]!.split(' '))),
      way: or(pick(WAYS[id] ?? [null])),
      size: or(pick(['quick', 'evening', 'long', s.size])),
      seconds: or(pick(id === 'photobooth' ? [3, 5, 10] : [undefined, 30, 60, 90])),
      step: or(s.step),
      picked: or(s.choice?.picked),
      id: or(pick(['mix', ...(s.choice?.packs ?? []).map((p: any) => p.id)])),
      on: or(random() < 0.7),
      heard: or(pick([undefined, undefined, true])),
      pick: or(whole(2)),
      turn: or(s.turn),
      move: or(s.moves),
      // Often the photo that the other one asked for, or a retake would hardly ever begin.
      index: or(id === 'photobooth' ? (s.retake?.index ?? whole(12)) : s.index),
      number: or(s.number),
      round: or(s.round),
      column: or(whole(s.columns ?? 7)),
      card: or(pick(hidden.length ? hidden : [...Array(40).keys()])),
      length: or(pick(['quick', 'usual', 'long'])),
      answer: or(pick([...people.map((x) => x.id), 'Pizza', ' ', s.min, ...(s.choices ?? [])])),
      right: or(random() < 0.5),
      ready: or(random() < 0.7),
      prompts: or(s.prompts),
      timer: or(s.timer),
      ...(id === 'photobooth' && { clip: or(s.clip) }),
      frame: or(pick(['white', 'slate'])),
      line: or('Same time next week'),
      text: or(NOTE),
      tool: or(pick(TOOLS)),
      color: or(pick(['#1c1e20', '#c8372d'])),
      width: or(4 + whole(117)),
      alpha: or(10 + whole(91)),
      points: or(Array.from({ length: 1 + whole(2) }, () => [whole(1601), whole(1001)]).flat()),
      picks: or([0, 1]),
      layout: or('1x4'),
      strip: or({ layout: '2x2' }),
      change: or({ background: 'apart', place: { id: pick(people).id, x: random(), y: random(), size: 1 } }),
      ...(id === 'photobooth' && { filter: or(pick(['none', 'mono', 'pastel'])) }),
      // Only for Four in a row, so that the other games get the same numbers as before.
      ...(id === 'four' && { board: or(random() < 0.5 ? s.size : whole(3)), yes: or(random() < 0.5) }),
    };
  };
  const pass = (ms: number) => {
    const end = time + ms;
    for (;;) {
      const [next] = plans.filter((p) => p.at <= end).sort((a, b) => a.at - b.at);
      if (!next) break;
      plans = plans.filter((p) => p !== next);
      time = Math.max(time, next.at);
      next.run();
    }
    time = end;
  };

  people.forEach(connect);
  room.startGame(id);
  people.forEach(ask);
  assert.ok(people.every((p) => p.state));
  const seen = new Set<string>();
  for (let step = 0; step < steps; step++) {
    const p = pick(people);
    const dice = random();
    if (dice < 0.02 && p.line) {
      room.disconnect(p.person, p.line);
      p.line = null;
    } else if (!p.line) connect(p);
    else if (dice < 0.05)
      connect(p); // Opened in a second tab.
    // A whole set of photos takes half a minute, and has to be over before one is taken again.
    else if (dice < 0.15) pass(random() * (id === 'photobooth' ? 40_000 : 4000));
    else if (dice < 0.151) pass(AWAY_MS * 4);
    else if (dice < 0.17)
      room.receive(p.person, p.line, { type: 'react', kind: pick<unknown>(random() < 0.7 ? REACTIONS : JUNK) });
    else {
      const sent = { type: 'play', visit: p.visit, message: message(p) };
      try {
        room.receive(p.person, p.line, sent);
      } catch (error) {
        assert.fail(`${JSON.stringify(sent.message)} broke it: ${(error as Error).stack}`);
      }
    }
    if (p.state.phase) seen.add(p.state.phase);
    if (p.state.winner) seen.add('won');
    if (p.state.round % 1000 > 0) seen.add('photos');
    if (p.state.retaken) seen.add('retaken');
    if (Object.values<any>(p.state.doodles ?? {}).some((d) => d.strokes.length)) seen.add('doodles');
  }
  // However it went, both can still go back to the space.
  for (const p of people) if (!p.line) connect(p);
  room.receive(people[0]!.person, people[0]!.line!, { type: 'back', visit: people[0]!.visit });
  for (const p of people) for (const type of ['opened', 'opened']) room.receive(p.person, p.line!, { type });
  assert.doesNotThrow(() => pass(AWAY_MS * 10));
  return seen;
}

/** For the tests. A file for each section, so that they run at the same time. */
export function tryEverything(section: Section) {
  for (const { id } of GAMES.filter((g) => g.section === section))
    test(`${id} survives people pressing everything while connections drop`, (t) => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 12; seed++) {
        t.mock.method(Math, 'random', seeded(seed * 1000));
        // Finding every pair by luck takes longer.
        for (const phase of play(id, seed, id === 'memory' ? 6000 : 1500)) seen.add(phase);
        t.mock.restoreAll();
      }
      // Otherwise this would only be testing the first page.
      const far: Record<string, string> = { four: 'won', photobooth: 'photos' };
      assert.ok(seen.has(far[id] ?? 'over'), `only got to: ${[...seen].join()}`);
      if (id === 'photobooth') assert.ok(seen.has('retaken'), 'never took one photo again');
      if (id === 'photobooth') assert.ok(seen.has('doodles'), 'never drew on the strip');
      if (id === 'drawing') assert.ok(seen.has('squiggle') && seen.has('show'), 'never drew at the same time');
    });
}
