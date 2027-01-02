import { clamp } from '@/scene/shared/lib/ease';

import { shortTurn, yawBetween } from '@/cube/shared/lib/turn';
import type { InRoom } from '@/cube/entities/world';
import type { Measured } from '@/cube/features/decor';

import { gapBetween, type walkable } from '../../../roam';
import { FOOT_SIDES, HER_STRIDE, type Side, type WithFoot } from '../../figure';
import {
  facedWith,
  type Feet,
  feetUnder,
  type Looking,
  otherOf,
  type Stance,
} from './feet';

/** A foot to be put `down`, and the way her head looks by then. */
type Plant = Looking & WithFoot & { down: InRoom };

/** One step: `side`'s foot goes round her other one, which turns where it stands. */
export type Step = Readonly<{
  side: Side;
  about: InRoom;
  /** The way from that other foot to this one as it is lifted, and by how much that turns. */
  starts: number;
  by: number;
  /** How far apart her feet are before, half way round and after. */
  far: readonly [before: number, midway: number, after: number];
  /** The way her head looks before and after. */
  headYaw: readonly [number, number];
}>;

/** A way from stance to stance, as she walks it. */
type Way = ReturnType<typeof walkable>;

/** What tells one manner of walking a way from another. */
type Manner = Readonly<{
  leads: Side;
  /** How many times a foot is put down on the way itself, and how far from its ends at the most. */
  middles: number;
  before: number;
  after: number;
}>;

/** Her feet put down over `way` in one `manner`, the last two of them as they are in `to`. */
function plantsIn(
  { leads, middles, before, after }: Manner,
  way: Way,
  to: Stance,
): Plant[] {
  const sideOf = (nth: number): Side =>
    nth % 2 === 0 ? leads : otherOf(leads);
  const apart = (way.measures - before - after) / Math.max(1, middles - 1);
  const ends = feetUnder(to);
  const over = Array.from({ length: middles }, (_, nth): Plant => {
    const gone = middles === 1 ? way.measures / 2 : before + nth * apart;
    const { u, v, yaw } = way.at(gone);
    return { foot: sideOf(nth), down: { u, v }, headYaw: yaw };
  });
  const last = over.at(-1)?.headYaw ?? to.headYaw;
  return [
    ...over,
    ...[0.5, 1].map((share, nth): Plant => {
      const foot = sideOf(middles + nth);
      return {
        foot,
        down: ends[foot],
        headYaw: yawBetween(last, to.headYaw, share),
      };
    }),
  ];
}

/** Her feet may be so much nearer each other than they stand, or farther apart, and it costs her so much. */
const NEAREST = 0.5;
const FARTHEST = 1.5;
const STRAINS = 20;
/** What a step costs, by what one a whole stride too long would. */
const A_STEP = 0.12;

/** How ill a way is walked by those `plants`. */
function costOf(from: Feet, plants: readonly Plant[]): number {
  let feet = from;
  let cost = 0;
  for (const { foot, down } of plants) {
    feet = { ...feet, [foot]: down };
    const strides = gapBetween(feet.left, feet.right) / HER_STRIDE;
    const isStrained = strides < NEAREST || strides > FARTHEST;
    cost += A_STEP + (strides - 1) ** 2 + (isStrained ? STRAINS : 0);
  }
  return cost;
}

/** How far from the end of a way a foot is tried on it, in strides. */
const ENDS = [0.5, 0.85, 1.2, 1.5].map((strides) => strides * HER_STRIDE);

/** The feet she puts down from stance to stance over `way`: in whichever manner keeps them nearest a stride apart. */
function plantsOver(way: Way, from: Stance, to: Stance): Plant[] {
  const strides = way.measures / HER_STRIDE;
  const least = Math.max(0, Math.floor(strides / FARTHEST) - 2);
  const counts = Array.from(
    { length: Math.ceil(strides) + 2 - least },
    (_, nth) => least + nth,
  );
  const ends = ENDS.filter((end) => end < way.measures);
  const manners = FOOT_SIDES.flatMap((leads) =>
    counts.flatMap((middles): Manner[] =>
      middles < 2
        ? [{ leads, middles, before: 0, after: 0 }]
        : ends.flatMap((before) =>
            ends
              .filter((after) => before + after < way.measures)
              .map((after) => ({ leads, middles, before, after })),
          ),
    ),
  );
  const feet = feetUnder(from);
  let best: Plant[] = [];
  let cheapest = Infinity;
  for (const manner of manners) {
    const plants = plantsIn(manner, way, to);
    const cost = costOf(feet, plants);
    if (cost >= cheapest) continue;
    [best, cheapest] = [plants, cost];
  }
  return best;
}

/** How far past her ankle the toe of a foot in the air is, and how near her other one it is carried where there is no room, and where there is. */
export const TOE_OUT = 0.068;
export const CARRIED_NEAR = 0.032;
const WIDE = 0.085;

/** The least turn of a step that has a way round to choose, and to be a whole half turn. */
const SHORT = 1.9;

/**
 * Which way round a foot goes: the shorter, and where neither is much shorter
 * the one that has her face the way she goes half way through it; or, for
 * somebody who looks `back`, the other.
 */
function turnFor(facing: number, by: number, headYaw: number, back: boolean) {
  if (Math.abs(by) < SHORT) return by;
  const isAhead = Math.cos(facing + by / 2 - headYaw) >= 0;
  return isAhead === back ? by - Math.sign(by) * 2 * Math.PI : by;
}

/** What a way is walked over, and whether she looks back in the `nth` step of it. */
type Underfoot = { floor: Measured; looksBack: (nth: number) => boolean };

/** How she walks `way` from stance to stance. */
export function stepsOver(
  way: Way,
  [from, to]: readonly [Stance, Stance],
  { floor, looksBack }: Underfoot,
): Step[] {
  let feet = feetUnder(from);
  let { headYaw } = from;
  return plantsOver(way, from, to).map((plant, nth): Step => {
    const { foot: side, down } = plant;
    const about = feet[otherOf(side)];
    const yawTo = ({ u, v }: InRoom) => Math.atan2(v - about.v, u - about.u);
    const starts = yawTo(feet[side]);
    const turn = shortTurn(yawTo(down) - starts);
    const by = turnFor(
      facedWith(side, starts),
      turn,
      plant.headYaw,
      looksBack(nth),
    );
    const [before, after] = [
      gapBetween(about, feet[side]),
      gapBetween(about, down),
    ];
    const room = clamp(floor.clearAt(about) - TOE_OUT, CARRIED_NEAR, WIDE);
    const round = Math.min(1, Math.abs(by) / Math.PI);
    const far = (before + after) / 2;
    const midway = far + (Math.min(far, room) - far) * round;
    const step: Step = {
      side,
      about,
      starts,
      by,
      far: [before, midway, after],
      headYaw: [headYaw, plant.headYaw],
    };
    feet = { ...feet, [side]: down };
    ({ headYaw } = plant);
    return step;
  });
}
