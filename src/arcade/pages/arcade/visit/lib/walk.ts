/** How far apart the machines stand, in widths of a cabinet. */
export const STEP = 1.25;

/** Where somebody stands along the row, a machine's number being where it is. */
export type Walk = {
  position: number;
  /** The machine they stand before, or are on their way to. */
  front: number;
  /** A run to somewhere far down the row; null for a walk. */
  run: Run | null;
};

type Run = {
  startedAt: number;
  /** Seconds since it began. */
  gone: number;
};

/** How many machines of the way are seen at either end of a run. */
const SEEN = 5;

/** Seconds until the lights are out, and nobody sees how far it is. */
const LIGHTS_OUT = 0.55;

/** The share of the way left that a walk covers in a second, as the rate of a decay, and what a run comes in at. */
const PACE = 8.5;
const RUN_PACE = 4.2;

/** How near is there. */
const THERE = 0.002;

export const standingAt = (front: number): Walk => ({
  position: front,
  front,
  run: null,
});

/** Off to `front`: at a run where it is farther than anybody would watch. */
export const setOff = ({ position }: Walk, front: number): Walk =>
  Math.abs(front - position) <= SEEN
    ? { position, front, run: null }
    : { position, front, run: { startedAt: position, gone: 0 } };

/** Whether the lights are out for a run. */
export const isDark = ({ run, front, position }: Walk): boolean =>
  run !== null && (run.gone < LIGHTS_OUT || Math.abs(front - position) > 2);

/** Whether it has come to rest. */
export const isStanding = ({ position, front }: Walk): boolean =>
  position === front;

/** The walk `seconds` later. */
export function walked(walk: Walk, seconds: number): Walk {
  const { position, front, run } = walk;
  if (isStanding(walk)) return run === null ? walk : standingAt(front);
  const way = Math.sign(front - position);
  if (run !== null && run.gone < LIGHTS_OUT) {
    const gone = run.gone + seconds;
    const share = Math.min(1, gone / LIGHTS_OUT);
    const isOut = gone >= LIGHTS_OUT;
    return {
      front,
      position: isOut
        ? front - way * SEEN
        : run.startedAt + way * SEEN * share * share,
      run: { ...run, gone },
    };
  }
  const pace = run === null ? PACE : RUN_PACE;
  const left = (front - position) * Math.exp(-pace * seconds);
  return Math.abs(left) < THERE
    ? standingAt(front)
    : { position: front - left, front, run };
}

/** How strange the game of the machine at `nth` is: a known one in other clothes at the door, and ever less so. */
export const strangenessAt = (nth: number): number => (nth - 1) / (nth + 23);
