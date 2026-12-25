import type { Placed } from '../../row';

/** How far apart the machines stand, in widths of a cabinet. */
export const STEP = 1.25;

/** Where somebody stands along the row, a machine's number being where it is. */
export type Walk = Placed & {
  position: number;
  /** A run to somewhere far down the row; null for a walk. */
  run: Run | null;
};

type Run = {
  leftFrom: number;
  /** Seconds since it began. */
  soFar: number;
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

export const standingAt = (standsAt: number): Walk => ({
  position: standsAt,
  standsAt,
  run: null,
});

/** Off to `front`: at a run where it is farther than anybody would watch. */
export const setOff = ({ position }: Walk, standsAt: number): Walk =>
  Math.abs(standsAt - position) <= SEEN
    ? { position, standsAt, run: null }
    : { position, standsAt, run: { leftFrom: position, soFar: 0 } };

/** Whether the lights are out for a run. */
export const isDark = ({ run, standsAt, position }: Walk): boolean =>
  run !== null && (run.soFar < LIGHTS_OUT || Math.abs(standsAt - position) > 2);

/** Whether it has come to rest. */
export const isStanding = ({ position, standsAt }: Walk): boolean =>
  position === standsAt;

/** The walk `seconds` later. */
export function walked(walk: Walk, seconds: number): Walk {
  const { position, standsAt, run } = walk;
  if (isStanding(walk)) return run === null ? walk : standingAt(standsAt);
  const way = Math.sign(standsAt - position);
  if (run !== null && run.soFar < LIGHTS_OUT) {
    const soFar = run.soFar + seconds;
    const share = Math.min(1, soFar / LIGHTS_OUT);
    const isOut = soFar >= LIGHTS_OUT;
    return {
      standsAt,
      position: isOut
        ? standsAt - way * SEEN
        : run.leftFrom + way * SEEN * share * share,
      run: { ...run, soFar },
    };
  }
  const pace = run === null ? PACE : RUN_PACE;
  const left = (standsAt - position) * Math.exp(-pace * seconds);
  return Math.abs(left) < THERE
    ? standingAt(standsAt)
    : { position: standsAt - left, standsAt, run };
}

/** How strange the game of the machine at `nth` is: a known one in other clothes at the door, and ever less so. */
export const strangenessAt = (nth: number): number => (nth - 1) / (nth + 23);
