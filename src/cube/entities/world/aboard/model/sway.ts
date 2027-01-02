/**
 * How a carriage throws those in it about: out of its bends, against its
 * brakes, over the joints of its rails and with every unevenness of its track.
 * All of it is told by where the carriage is, so that whoever is in it feels
 * the same thing at once.
 */
import { clamp01 } from '@/scene/shared/lib/ease';

import type { CoachName } from '@/cube/shared/backend-protocol';
import { METRE } from '@/cube/shared/lib/room-shape';

import {
  bendAt,
  type SideDice,
  type Spot,
  type TrainAt,
  trainsAt,
} from '../../line';
import { COACH, fromMiddle, type Service, TRAINS } from '../../train';

/** What one in a carriage feels of it at an instant. */
export type Sway = {
  /** What pushes them, ahead and to the right of the way its line goes, as a share of their weight. */
  push: Spot;
  /** How far the carriage is from where its track has it: up, and to the right, in room sides. */
  thrown: readonly [up: number, right: number];
  /** Radians it is rolled by, clockwise as seen along the way its line goes. */
  rolled: number;
  /** How hard it has just knocked over a joint, from 0 to 1. */
  knock: number;
  /** Which of its line's stretches it is on: whoever rides into the next may be thrown off their feet there, all in it at once. */
  nthStretch: number;
};

const GRAVITY = 9.81 * METRE;
/** The speed a track's unevenness is told at, in rooms a second. */
const TOLD_AT = 3;
/** How long after and before an instant a train's speed is compared for what its brakes do, in seconds. */
const BRAKED_OVER = 0.15;

/** A track's unevenness: how long each of its waves is, in rooms, and how high. */
type Waves = ReadonlyArray<readonly [long: number, high: number]>;

const SIDEWAYS: Waves = [
  [7.3, 0.5],
  [2.9, 0.35],
  [0.61, 0.15],
];
const UPWARDS: Waves = [
  [4.7, 0.5],
  [1.7, 0.3],
  [0.37, 0.2],
];
const ROLLING: Waves = [
  [5.9, 0.6],
  [2.3, 0.4],
];

/** How uneven a track is `along` it, from -1 to 1. */
function wavesAt(waves: Waves, along: number): number {
  let sum = 0;
  for (const [nth, [long, high]] of waves.entries())
    sum += high * Math.sin((2 * Math.PI * along) / long + nth * 1.9);
  return sum;
}

/** How far the worst carriage is thrown about at the speed that is told at: to a side and up, and rolled, in radians. */
const MOST = { side: 0.022 * METRE, up: 0.011 * METRE, roll: 0.011 } as const;
/** How far a joint throws it up, and how a knock dies away: how often it swings in a second, and in how many seconds it is a third. */
const KNOCK = { up: 0.014 * METRE, swings: 6.5, dies: 0.085 } as const;

/** How many seconds ago a place `along` went over its track's last joint; null where it has none, or stands. */
const sinceJoint = (
  rail: number | null,
  along: number,
  { speed, heading }: TrainAt,
): number | null => {
  if (rail === null || speed === 0) return null;
  const onward = along * heading;
  return (onward - Math.floor(onward / rail) * rail) / speed;
};

/** How far apart along a line the places are where a bend may take one off their feet. */
const LURCHES_EVERY = 5;

/** What the `carriage` somebody is in does to them at an instant. */
export function swayOf(
  { line, table, look, beside }: Service,
  sideOf: SideDice,
  { train: nth, carriage }: CoachName,
  epochMs: number,
): Sway {
  const at = (ms: number): TrainAt =>
    trainsAt({ table, beside }, sideOf, epochMs + ms)[nth];
  const [before, now, after] = [
    at(-BRAKED_OVER * 1000),
    at(0),
    at(BRAKED_OVER * 1000),
  ];
  const { speed, heading } = now;
  const { shake, rail } = TRAINS[look.kind];
  const along = now.along + fromMiddle(look.carriages, carriage);
  const gained = (after.speed - before.speed) / (2 * BRAKED_OVER);
  const rough = shake * (0.7 + 0.6 * look.worn) * (speed / TOLD_AT);
  let [knocked, knock] = [0, 0];
  for (const bogie of [-COACH.bogie, COACH.bogie]) {
    const since = sinceJoint(rail, along + bogie, now);
    if (since === null) continue;
    const left = Math.exp(-since / KNOCK.dies);
    knocked += left * Math.sin(2 * Math.PI * KNOCK.swings * since);
    knock = Math.max(knock, left);
  }
  return {
    push: [
      (-heading * gained) / GRAVITY,
      (-speed * speed * bendAt(line, along)) / GRAVITY,
    ],
    thrown: [
      rough * (MOST.up * wavesAt(UPWARDS, along) + KNOCK.up * knocked),
      rough * MOST.side * wavesAt(SIDEWAYS, along),
    ],
    rolled: rough * MOST.roll * wavesAt(ROLLING, along),
    knock: clamp01(rough * knock),
    nthStretch: Math.floor(along / LURCHES_EVERY),
  };
}

/** How hard a bend has to push for it, and how hard it does at the worst, as a share of one's weight. */
const LURCHES = { from: 0.16, worst: 0.3 } as const;

/** How badly a push to one side throws whoever stands, from 0, where they keep their feet, to 1. */
export const thrownBy = (sideways: number): number =>
  clamp01((Math.abs(sideways) - LURCHES.from) / (LURCHES.worst - LURCHES.from));
