import { ramp } from '@/scene/shared/lib/ease';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  HOLE_SIDE,
  holeMiddle,
  type InRoom,
  isRoom,
  type Pose,
  type Quarter,
} from '@/cube/entities/world';

import { walk } from './body';
import { type Cued, NO_CUES } from './cue';
import type { Ways } from './door';
import type { InHand } from './match';

/**
 * How far over the floor a match is thrown, in the body's own room sides:
 * aside, and ahead, to where the gaze has it `under` its middle, as near or far
 * as the hand cares to throw.
 */
const THROWN = { aside: 0.16, near: 0.3, far: 0.55, under: Math.PI / 7 };

/** Seconds a thrown match flies to the floor, and then hops on it. */
const FLIES = 0.58;
const HOPS = 0.2;
/** Seconds it lies there. */
const LIES = 1.6;
/** Seconds a puff of a dead match's smoke hangs, the last one over where it lay. */
export const SMOKE_HANGS = 1.1;
/** How many flights long the fall of one that meets no floor is: past the slab, to the floor below. */
const PLUNGES = 1.3;

/**
 * A match thrown `thrownFor` seconds ago, as the fingers let go of it: `was`,
 * in the hand of a body at `from`. It comes down at `landing`, in the frame of
 * `from`'s room, and there meets the floor, or, `plunging`, the hole in it or
 * the drop out of the cube.
 */
export type Thrown = {
  from: Pose;
  was: InHand;
  landing: InRoom;
  plunging: boolean;
  thrownFor: number;
};

/** The match a body has thrown, null once there is nothing left of it to see. */
export type WithThrown = { thrown: Thrown | null };

/** Whether `at`, in its own room's frame, is over the hole in `quarter` of it. */
function isOverHole({ u, v }: InRoom, quarter: Quarter): boolean {
  const middle = holeMiddle(quarter);
  return (
    Math.max(Math.abs(u - middle.u), Math.abs(v - middle.v)) < HOLE_SIDE / 2
  );
}

/** How far ahead of a body looking up by `elevation` its match comes down: in sight of it, where it can be. */
function aheadBy(elevation: number): number {
  const { near, far, under } = THROWN;
  const seenAt = EYE_HEIGHT / Math.tan(Math.max(0.01, under - elevation));
  return Math.min(far, Math.max(near, seenAt));
}

/**
 * The match `was` as a body at `from` throws it, ahead and to its right, among
 * `walls`, `hole` being its room's: it comes down where a body walking there
 * would come to stand, so no wall is flown through and it lies clear of them all.
 */
export function letGoOf(
  was: InHand,
  from: Pose,
  walls: Ways,
  hole: Quarter | null,
): Thrown {
  const { x, y, yaw, elevation, scale } = from;
  const [cos, sin] = [Math.cos(yaw) * scale, Math.sin(yaw) * scale];
  const { aside } = THROWN;
  const ahead = aheadBy(elevation);
  const at = walk(
    from,
    ahead * cos - aside * sin,
    ahead * sin + aside * cos,
    walls,
  );
  const [east, south] = [Number(at.x - x), Number(at.y - y)];
  const isHere = east === 0 && south === 0;
  return {
    from,
    was,
    landing: { u: at.u + east, v: at.v + south },
    plunging:
      !isRoom(at.n, at.x, at.y) ||
      (isHere && hole !== null && isOverHole(at, hole)),
    thrownFor: 0,
  };
}

const comesDownAfter = ({ plunging }: Thrown): number =>
  plunging ? FLIES * PLUNGES : FLIES;

/** How long after it is let go `thrown` is still there to be seen. */
const isThereFor = (thrown: Thrown): number =>
  thrown.plunging ? comesDownAfter(thrown) : FLIES + HOPS + LIES;

/** `thrown` `dt` seconds on. */
export function thrownAfter(
  thrown: Thrown | null,
  dt: number,
): Cued & WithThrown {
  if (thrown === null) return { thrown, cues: NO_CUES };
  const thrownFor = thrown.thrownFor + dt;
  const down = comesDownAfter(thrown);
  const lands = thrown.thrownFor < down && thrownFor >= down;
  return {
    thrown:
      thrownFor >= isThereFor(thrown) + SMOKE_HANGS
        ? null
        : { ...thrown, thrownFor },
    cues: lands ? [{ cue: 'match', does: 'lands' }] : NO_CUES,
  };
}

/** How a thrown match is getting on. */
export type Flight = {
  /** How far it has come to where it lands, 0 to 1, and past that one that is `plunging`. */
  crossed: number;
  /** How far it is into its hop there, 0 to 1. */
  hopped: number;
  /** Seconds since it came down, negative while it flies. */
  downFor: number;
  /** Seconds until it is gone and its last smoke is all there is, negative from then on. */
  leftFor: number;
};

export function flightOf(thrown: Thrown): Flight {
  const { thrownFor: t, plunging } = thrown;
  const down = comesDownAfter(thrown);
  return {
    crossed: Math.min(t, down) / FLIES,
    hopped: plunging ? 0 : ramp(t, FLIES, FLIES + HOPS),
    downFor: t - down,
    leftFor: isThereFor(thrown) - t,
  };
}
