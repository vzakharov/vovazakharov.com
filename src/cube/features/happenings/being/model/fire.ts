import { ramp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  cross,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import { type Joints, SKULL } from '../../figure';
import { between, panel } from '../../solid';

/** How many times a second a flame takes another pose. */
const POSES_A_SECOND = 7;
/** The poses a flame has. */
const POSES = 6;

/** Which pose of the fire's it is at `seconds` since the epoch. */
const poseAt = (seconds: number): number =>
  Math.floor(seconds * POSES_A_SECOND);

/** A flame's colours from the outside in, each a cut-out inside the last. */
const COLOURS = [0xd6_26_0c, 0xf5_7d_10, 0xfd_cc_2e, 0xff_f3_c4] as const;
/** How high, wide and thick each colour stands, against the outermost. */
const COLOUR_SIZES = [
  { high: 1, wide: 1, thick: 0.34 },
  { high: 0.68, wide: 0.68, thick: 0.46 },
  { high: 0.42, wide: 0.42, thick: 0.58 },
  { high: 0.22, wide: 0.24, thick: 0.68 },
] as const;

/**
 * A tongue of flame: where on the body it stands, how it leans out from it,
 * its height in body heights, how many colours it has, and when it goes out
 * under the shower, counting the tongues.
 */
type Tongue = {
  foot: (joints: Joints) => Vec3;
  leans: readonly [right: number, ahead: number];
  stands: number;
  colours: number;
  goes: number;
};

/** A point `along` an arm of the way from its shoulder to its hand. */
const onArm =
  (arm: 0 | 1, along: number) =>
  ({ arms }: Joints): Vec3 =>
    between(arms[arm].shoulder, arms[arm].hand, along);

/** A point of the head, in head's halves: to its face, up, and to its right. */
const onHead =
  (face: number, up: number, right: number) =>
  ({ skull, stature }: Joints): Vec3 =>
    plus(
      skull.middle,
      times(
        skull.turn([SKULL.deep * face, SKULL.tall * up, SKULL.wide * right]),
        stature / 2,
      ),
    );

/** A point of the trunk: up the spine, and out of its middle in body heights. */
const onTrunk =
  (up: number, right: number, ahead: number) =>
  (joints: Joints): Vec3 =>
    plus(
      between(joints.hips, joints.neck, up),
      plus(
        times(joints.side, joints.stature * right),
        times(joints.front, joints.stature * ahead),
      ),
    );

const TONGUES: readonly Tongue[] = [
  {
    foot: onHead(-0.2, 0.7, 0),
    leans: [0, 0],
    stands: 0.3,
    colours: 4,
    goes: 15,
  },
  {
    foot: onHead(0.1, 0.5, -0.9),
    leans: [-0.35, 0],
    stands: 0.2,
    colours: 3,
    goes: 12,
  },
  {
    foot: onHead(-0.1, 0.4, 0.9),
    leans: [0.35, 0],
    stands: 0.22,
    colours: 3,
    goes: 13,
  },
  {
    foot: onHead(-0.9, 0, 0),
    leans: [0, -0.3],
    stands: 0.24,
    colours: 3,
    goes: 9,
  },
  { foot: onArm(0, 0), leans: [-0.3, 0], stands: 0.24, colours: 4, goes: 14 },
  { foot: onArm(1, 0), leans: [0.3, 0], stands: 0.22, colours: 4, goes: 11 },
  {
    foot: onArm(0, 0.4),
    leans: [-0.4, 0.1],
    stands: 0.17,
    colours: 3,
    goes: 7,
  },
  {
    foot: onArm(1, 0.35),
    leans: [0.4, -0.1],
    stands: 0.18,
    colours: 3,
    goes: 6,
  },
  {
    foot: onArm(0, 0.72),
    leans: [-0.2, -0.2],
    stands: 0.16,
    colours: 3,
    goes: 4,
  },
  {
    foot: onArm(1, 0.75),
    leans: [0.2, 0.2],
    stands: 0.15,
    colours: 3,
    goes: 2,
  },
  { foot: onArm(0, 0.97), leans: [-0.1, 0], stands: 0.21, colours: 3, goes: 1 },
  { foot: onArm(1, 0.97), leans: [0.1, 0], stands: 0.2, colours: 3, goes: 0 },
  {
    foot: onTrunk(0.55, -0.09, 0.085),
    leans: [-0.15, 0.9],
    stands: 0.2,
    colours: 3,
    goes: 8,
  },
  {
    foot: onTrunk(0.3, 0.07, 0.085),
    leans: [0.15, 1],
    stands: 0.16,
    colours: 3,
    goes: 3,
  },
  {
    foot: onTrunk(0.6, 0.07, -0.07),
    leans: [0.1, -0.45],
    stands: 0.24,
    colours: 3,
    goes: 10,
  },
  {
    foot: onTrunk(0.35, -0.08, -0.07),
    leans: [-0.1, -0.4],
    stands: 0.2,
    colours: 3,
    goes: 5,
  },
];

const Rolls = roll.over(
  roll.key({ tongue: roll.int, pose: roll.int }),
  roll.struct({
    high: roll.uniform(0.72, 1.22),
    wide: roll.uniform(0.85, 1.15),
    /** How far the middle and the tip stand off the foot, in its heights. */
    belly: roll.uniform(-0.16, 0.16),
    tip: roll.uniform(-0.3, 0.3),
    turn: roll.uniform(-0.5, 0.5),
  }),
);
const rolled = rollWith(Rolls, (path) =>
  pathHash('0')(`cube/happenings/fire/${path}`),
);
const SHAPES = TONGUES.map((_, tongue) =>
  Array.from({ length: POSES }, (__, pose) => {
    const { high, wide, belly, tip, turn } = rolled.at({ tongue, pose });
    return { high, wide, belly, tip, turn };
  }),
);

/** A ring of a tongue: its middle, and how far it goes across and through. */
type Ring = { mid: Vec3; broad: number; thick: number };

/**
 * One colour of a tongue: a four-sided spike standing on its narrow foot,
 * widest at its belly and kinked there, closed to a point.
 */
function spike(
  room: Room,
  [foot, belly, tip]: readonly [Ring, Ring, Vec3],
  [across, through]: readonly [Vec3, Vec3],
  tint: number,
): Quad[] {
  const made = { stuff: 'flame', tint } as const;
  const corner = ({ mid: at, broad: wide, thick }: Ring, turn: number): Vec3 =>
    plus(
      at,
      turn % 2 === 0
        ? times(across, turn === 0 || turn === 4 ? wide : -wide)
        : times(through, turn === 1 ? thick : -thick),
    );
  return [0, 1, 2, 3].flatMap((turn) => {
    const [low, lowNext] = [corner(foot, turn), corner(foot, turn + 1)];
    const [mid, midNext] = [corner(belly, turn), corner(belly, turn + 1)];
    return [
      panel(room, [lowNext, low, mid, midNext], made),
      panel(room, [midNext, mid, tip, tip], made),
    ];
  });
}

/** How a fire stands: how high each of its tongues is, 0 one gone out. */
export type Burning = (tongue: { index: number; goes: number }) => number;

/** Seconds a fire takes to have the whole of what it has caught. */
const CATCHES = 1.6;
/** Seconds under the water until the first tongue goes, and between two. */
const DROWNS = { from: 0.8, each: 0.36, takes: 0.45 } as const;
/** Seconds under the water until the fire is out. */
export const DROWNED =
  DROWNS.from + DROWNS.each * (TONGUES.length - 1) + DROWNS.takes;

/** A fire `age` seconds after the match, the last to go the first to catch. */
export const catching =
  (age: number): Burning =>
  ({ goes }) => {
    const late = (1 - goes / (TONGUES.length - 1)) * (CATCHES - 0.4);
    return ramp(age, late, late + 0.4);
  };

/** When the tongue going out in turn `goes` is out, in seconds under the water. */
const outAt = (goes: number): number =>
  DROWNS.from + DROWNS.each * goes + DROWNS.takes;

/** A fire `age` seconds under the shower: its tongues go out one by one. */
export const drowning =
  (age: number): Burning =>
  ({ goes }) =>
    1 - ramp(age, outAt(goes) - DROWNS.takes, outAt(goes));

/** The tongues gone out at `age` seconds under the water, each where it stood and how long ago. */
export const hissing = (
  joints: Joints,
  age: number,
): Array<{ at: Vec3; ago: number; index: number }> =>
  TONGUES.map(({ foot, goes }, index) => ({
    at: foot(joints),
    ago: age - outAt(goes),
    index,
  })).filter(({ ago }) => ago >= 0);

/** How brightly a fire `burning` so lights what is round it at `seconds`, 0 to about 1. */
export function brightness(burning: Burning, seconds: number): number {
  const whole = TONGUES.reduce(
    (sum, { goes }, index) => sum + burning({ index, goes }),
    0,
  );
  const shape = SHAPES[0]?.[poseAt(seconds) % POSES];
  return (whole / TONGUES.length) * (0.8 + 0.2 * (shape?.high ?? 1));
}

/**
 * The flames on a body's upper half: paper cut-outs in flat colours, each
 * jumping from pose to pose on the shared clock, `swept` the way the air
 * takes them as the body runs.
 */
export function flames(
  room: Room,
  joints: Joints,
  seconds: number,
  burning: Burning,
  swept: Vec3,
): Quad[] {
  const pose = poseAt(seconds);
  return TONGUES.flatMap(
    ({ foot, leans, stands: high, colours, goes }, index) => {
      // Stepped, as the poses are: a flame has four sizes and is never between.
      const size = Math.ceil(4 * burning({ index, goes })) / 4;
      // Consecutive poses differ, and no two neighbours change alike.
      const shape =
        SHAPES[index]?.[(pose * (1 + (index % 2) * 4) + index) % POSES];
      if (size === 0 || shape === undefined) return [];
      const { front: ahead, side: right, stature: tall } = joints;
      const grows = unit(
        plus(
          plus(UP, swept),
          plus(times(right, 0.6 * leans[0]), times(ahead, 0.6 * leans[1])),
        ),
      );
      const outward = Math.atan2(leans[0], leans[1]) + shape.turn;
      const facing = plus(
        times(ahead, Math.cos(outward)),
        times(right, Math.sin(outward)),
      );
      const across = unit(cross(grows, facing));
      const through = cross(across, grows);
      const base = foot(joints);
      const tongue = high * tall * shape.high * size;
      const half = 0.2 * high * tall * shape.wide * (0.4 + 0.6 * size);
      return COLOUR_SIZES.slice(0, colours).flatMap((layer, colour) => {
        const reach = tongue * layer.high;
        const at = (up: number, off: number): Vec3 =>
          plus(
            base,
            plus(times(grows, up * reach), times(across, off * reach)),
          );
        return spike(
          room,
          [
            {
              mid: at(-0.08, 0),
              broad: 0.5 * half * layer.wide,
              thick: 0.8 * half * layer.thick,
            },
            {
              mid: at(0.32, shape.belly),
              broad: half * layer.wide,
              thick: half * layer.thick,
            },
            at(1, shape.tip),
          ],
          [across, through],
          COLOURS[colour] ?? COLOURS[0],
        );
      });
    },
  );
}
