import { pick } from '@/kernel/shared/lib/collections';

import type { Aboard } from '@/cube/shared/backend-protocol';
import type { Underfoot } from '@/cube/shared/lib/acoustics';
import {
  aboardAt,
  besideCoaches,
  carriedBy,
  type Coach,
  isCoachOpen,
  type Jolted,
  LEVEL_FLOOR,
  METRO_FLOOR,
  type Pose,
  shutIn,
  type Stride,
  thrownBy,
  type Tipped,
} from '@/cube/entities/world';
import {
  isStanding,
  lurchAt,
  type Player,
  type Ways,
} from '@/cube/features/player';

import { stillAsked } from '../../../screen';
import {
  carriageAt,
  coachesNear,
  floorIn,
  type Ride,
  strideIn,
  swayAt,
  type WithService,
} from '../../running';
import { CALMER, joltBy, leanAfter, pushedRight } from '../lib/thrown-about';

/** How a body's head is for what the metro does to it. */
type Shaken = Tipped & Jolted;

const STEADY: Shaken = { roll: 0, jolt: [0, 0, 0] };

/**
 * The half of a walk that has to do with the metro's trains: their carriages in
 * a body's way and under its feet, and the one it rides in, which takes it
 * along, `begun` being the ride the walk starts on.
 */
export type WalkAboard = {
  /** Where the seat is in the train that the body is on; null for on none. */
  seat: () => Aboard | null;
  /** What is underfoot in that train; null for on none. */
  underfoot: () => Underfoot | null;
  /** `pose` as the last frame left it, gone with the train the body is on to where that is now. */
  gone: (pose: Pose) => Pose;
  /** `ways` for a body at `pose`, with the trains in them as they are now. */
  among: (ways: Ways, pose: Pose) => Ways;
  /** `player` as such ways left them, `dt` seconds on: on a train now or off it, and thrown about by it. */
  after: (player: Player, dt: number) => Player;
  /** How the frame so left has their head. */
  shaken: () => Shaken;
  /** The stride of its line that the train the body is on is in; null for on none. */
  stride: () => Stride | null;
};

export function walkAboard(begun: Ride | null, now: () => number): WalkAboard {
  let ride = begun;
  let coaches: ReadonlyArray<Coach & WithService> = [];
  let shaken = STEADY;
  let lean = 0;
  /** The stretch of the line the last frame was on. */
  let stretch: number | null = null;
  const still = stillAsked();

  const isIn = ({ of }: Coach, { line, train, carriage }: Aboard): boolean =>
    of.line === line && of.train === train && of.carriage === carriage;
  const own = (): (Coach & WithService) | undefined => {
    const seat = ride?.aboard;
    return seat && coaches.find((coach) => isIn(coach, seat));
  };

  /** The ride of a body the frame has left at `pose`. */
  const rideAt = (pose: Pose): Ride | null => {
    const inside = own();
    const into =
      inside === undefined
        ? coaches.filter((coach) => isCoachOpen(coach))
        : [inside];
    const aboard = aboardAt(into, pose);
    if (aboard === null) {
      // No one leaves by a shut door, whatever pushed them there.
      return inside && !isCoachOpen(inside) ? ride : null;
    }
    const coach = into.find((one) => isIn(one, aboard));
    return coach ? { ...pick(coach, 'service'), aboard } : null;
  };

  return {
    seat: () => ride?.aboard ?? null,
    underfoot: () => ride && floorIn(ride),
    gone: (pose) => {
      const at = now();
      const carried =
        ride === null
          ? pose
          : carriedBy(carriageAt(ride, at), ride.aboard, pose);
      coaches = coachesNear(carried, at, ride);
      return carried;
    },
    among: (ways, pose) => {
      const inside = own();
      if (inside !== undefined && !isCoachOpen(inside)) return shutIn(inside);
      const { footingOf = () => LEVEL_FLOOR } = ways;
      return pose.n === METRO_FLOOR
        ? { ...ways, footingOf: besideCoaches(footingOf, coaches) }
        : ways;
    },
    after: (player, dt) => {
      ride = rideAt(player.pose);
      if (ride === null) {
        lean = leanAfter(lean, 0, dt);
        shaken = { ...STEADY, roll: lean };
        stretch = null;
        return player;
      }
      const sway = swayAt(ride, now());
      const sideways = pushedRight(sway, ride.aboard.turned);
      const share = still.matches ? CALMER : 1;
      lean = leanAfter(lean, share * sideways, dt);
      shaken = {
        roll: lean + share * sway.rolled * Math.cos(ride.aboard.turned),
        jolt: joltBy(carriageAt(ride, now()), sway, share),
      };
      const isNew = stretch !== null && stretch !== sway.nthStretch;
      stretch = sway.nthStretch;
      const howHard = thrownBy(sideways);
      if (!isNew || howHard === 0 || !isStanding(player)) return player;
      const { line } = ride.aboard;
      const slip = lurchAt([line, stretch], howHard, sideways > 0 ? 1 : -1);
      if (slip === null) return player;
      return {
        ...player,
        slips: [...player.slips, slip],
        cues: [...player.cues, { cue: 'slip', strength: slip.howBad }],
      };
    },
    shaken: () => shaken,
    stride: () => ride && strideIn(ride, now()),
  };
}
