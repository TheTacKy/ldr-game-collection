/** Who has said yes to replays, as the server tells this person. */
export interface Said {
  mine: boolean;
  both: boolean;
  /** Whether the other person has said yes. */
  theyAsked: boolean;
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
  /** Prompts finished in this game. */
  done: number;
  /** Clips held here. */
  clips: number;
}

export function consent({ able, said, refused, acting, lost, paused, filmed, done, clips }: Standing) {
  const on = able && !!said?.both && !refused;
  // As far as the other person's side knows. While our connection is lost, their yes may have come since.
  const agreed = able && !!said && (said.both || (said.mine && lost));
  return {
    able,
    on,
    mine: !!said?.mine && !refused,
    theyAsked: !!said?.theyAsked && !refused,
    record: on && acting && !lost && !paused,
    /** The picture goes straight between the two, so the other side may record until it hears that something changed. */
    sign: agreed && acting && filmed,
    /** A no that the server hasn't confirmed. */
    stopping: refused && agreed,
    /** The other person may have clips even when this one doesn't, as after a reload. */
    atStake: clips > 0 || (on && done > 0),
  };
}
