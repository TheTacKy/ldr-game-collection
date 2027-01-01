/** Who has said yes to replays, as the server tells this person. */
export interface Said {
  mine: boolean;
  both: boolean;
  /** Whether the other person has said yes. */
  theyAsked: boolean;
  /** The other person said no, and this page hasn't confirmed that it stopped. */
  hear: boolean;
  /** This person said no, and the other page hasn't confirmed that it stopped. */
  waiting: boolean;
  /** A no has ended replays for both, and nobody has asked for them since. */
  ended: boolean;
}
/** Everything that decides whether the acting may be recorded. */
export interface Standing {
  /** This browser can record. */
  able: boolean;
  said: Said | undefined;
  /** This person has said no, and the server hasn't confirmed it yet. */
  refused: boolean;
  /** A prompt is being acted out. */
  acting: boolean;
  /** This person's connection is lost. */
  lost: boolean;
  /** Somebody's is. */
  paused: boolean;
  /** Whoever acts has their camera on. */
  filmed: boolean;
  /** This person has. */
  seen: boolean;
  /** Prompts finished in this game. */
  done: number;
  /** Clips held here. */
  clips: number;
  /** The other person has gone for good, so there is nobody left to record. */
  over: boolean;
}

export function consent({ able, said, refused, acting, lost, paused, filmed, seen, done, clips, over }: Standing) {
  // A no that this page missed counts first, even if both have said yes again since.
  const on = able && !!said?.both && !refused && !said.hear;
  const waiting = !!said?.waiting;
  // As far as the other person's side knows. While our connection is lost, their yes may have come since.
  const agreed = able && !!said && (said.both || (said.mine && lost));
  const hearing = !!said?.hear && !said.both;
  return {
    able,
    on,
    mine: !!said?.mine && !refused,
    theyAsked: !!said?.theyAsked && !refused,
    record: on && acting && !lost && !paused && !over,
    /** The picture goes straight between the two, so the other side may record until it hears that something changed. */
    sign: !over && ((agreed && acting && filmed) || (waiting && seen)),
    /** A no that the server or the other page hasn't confirmed. */
    stopping: (refused && agreed) || (waiting && !said.both) || hearing,
    waiting,
    /** Over on both sides, with every clip gone. `deleted` is whether there can have been any. */
    ended: !!said?.ended && !said.hear && !waiting,
    deleted: acting || done > 0,
    /** The other person may have clips even when this one doesn't, as after a reload. */
    atStake: clips > 0 || (on && done > 0 && !over),
  };
}
