import type { Stamped } from '@/kernel/shared/typings';

import type { WithEye } from '@/gpu/shared/view';

import { METRE } from '@/cube/shared/lib/room-shape';
import { minus } from '@/cube/entities/world';
import { COMING_ON_SPEED, onAt } from '@/cube/features/decor';

import type { Centred } from '../../../machines';

/** How many metres off a machine is, at the most, when it is the first to come on. */
const WAKES_WITHIN = 8;

/** The first machine to come on: when, on the page's own clock, and how many metres off. */
type Spark = Stamped & { metresAway: number };

/** How many metres from the eye the middle of a machine's glass is. */
const metresOff = ({ centredAt }: Centred, { eye }: WithEye): number =>
  Math.hypot(...minus(centredAt, eye)) / METRE;

/** How many metres off the eye machines are on at `now`, the first of them having come on at `spark`: none before one has. */
const spreadTo = (spark: Spark | null, now: number): number =>
  spark === null
    ? 0
    : spark.metresAway + (COMING_ON_SPEED * (now - spark.at)) / 1000;

/**
 * Which machines are on for whoever looks: none until one of them has something
 * to show them from near, then that one, and the rest after it by how far off
 * they are. None goes off again.
 */
export type Power<At extends Centred> = {
  /**
   * Brings it up to `now`, on the page's own clock: `ready` are those of
   * `machines` the first may be among. Answers with those that have just begun
   * to come on. A frame calls this.
   */
  frame: (
    machines: readonly At[],
    ready: readonly At[],
    looking: WithEye,
    now: number,
  ) => At[];
  /** How many metres off the eye they are on. */
  within: () => number;
  /** How far on `machine` is, 0 to 1, as of the last frame. */
  onOf: (machine: At) => number;
  /** Takes them for on `within` so many metres from now on, whatever has happened. */
  stage: (within: number) => void;
};

export function powerOver<At extends Centred>(): Power<At> {
  let spark: Spark | null = null;
  let staged: number | null = null;
  let within = 0;
  let eye: WithEye = { eye: [0, 0, 0] };
  /** Those that were dark in the last frame, by id. */
  let dark: ReadonlySet<string> = new Set();

  const onOf = (machine: At): number => onAt(within, metresOff(machine, eye));

  return {
    frame: (machines, ready, looking, now) => {
      eye = looking;
      if (spark === null) {
        const metresAway = Math.min(
          ...ready.map((one) => metresOff(one, looking)),
        );
        if (metresAway <= WAKES_WITHIN) spark = { at: now, metresAway };
      }
      within = staged ?? spreadTo(spark, now);
      const begun = machines.filter(
        (machine) => dark.has(machine.id) && onOf(machine) > 0,
      );
      dark = new Set(
        machines.filter((machine) => onOf(machine) === 0).map(({ id }) => id),
      );
      return begun;
    },
    within: () => within,
    onOf,
    stage: (to) => {
      staged = to;
    },
  };
}
