import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  cross,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import {
  BARE_PAPER,
  centroid,
  type Drafting,
  GREEN_PEN,
  INK_WIDE,
  inked,
  lid,
  tube,
} from './line';
import {
  type Feet,
  type Grown,
  onItsWay,
  PIXEL,
  placing,
  type Side,
} from './pose';

/** The feet's own pixel: they are a little nearer than the rest of the sheet. */
export const FEET_PIXEL = 1.2 * PIXEL;

/** Half the hip, a leg's bone, and how high an ankle is over its sole, in pixels. */
const HIP = 49;
const BONE = 97;
const ANKLE = 30;

/** How high over the soles the hip is with both legs all but straight. */
const STANDS = ANKLE + 2 * BONE - 8;

/** How far a leg stretches. */
const REACH = 2 * BONE - 3;

const wayOf = (side: Side): 1 | -1 => (side === 'left' ? -1 : 1);

/** Where the ankle of `side` is, as `feet` hold it. */
const ankleOf = (feet: Feet, side: Side): Vec3 => [
  feet[`${side}Ahead`],
  ANKLE + feet[`${side}Up`],
  wayOf(side) * (HIP + 8 + feet[`${side}Aside`]),
];

/** The highest the hip is that both ankles still reach. */
function hipOf(feet: Feet): Vec3 {
  const ankles = [ankleOf(feet, 'left'), ankleOf(feet, 'right')] as const;
  const across = (ankles[0][2] + ankles[1][2]) * 0.3;
  const ahead = (ankles[0][0] + ankles[1][0]) * 0.3;
  const most = ankles.map((ankle, i) => {
    const off = Math.hypot(
      ankle[0] - ahead,
      ankle[2] - across - (i === 0 ? -HIP : HIP),
    );
    return ankle[1] + Math.sqrt(Math.max(400, REACH ** 2 - off ** 2));
  });
  const stood = Math.min(STANDS, ...most) - feet.dip;
  return [ahead * (1 - feet.sit), lerp(stood, 12, feet.sit), across];
}

/** A shoe about its ankle, its toe turned out, crossed over with a bow on the one foot and folded on the other. */
function shoe(drafting: Drafting, feet: Feet, side: Side): Quad[] {
  const way = wayOf(side);
  const [ahead, high, across] = ankleOf(feet, side);
  const lifted = clamp(feet[`${side}Up`] / 90, 0, 0.7);
  const out = way * 0.85;
  /** From the shoe's own `[to the toe, up, to the side]`. */
  const at = ([toe, up, aside]: Vec3): Vec3 => {
    // Off the floor the toe hangs a little.
    const [forth, over] = [
      toe * Math.cos(lifted) + up * Math.sin(lifted),
      up * Math.cos(lifted) - toe * Math.sin(lifted),
    ];
    return [
      ahead + forth * Math.cos(out) - aside * Math.sin(out),
      Math.max(high - ANKLE, high - ANKLE + over),
      across + forth * Math.sin(out) + aside * Math.cos(out),
    ];
  };
  const ring = (toe: number, up: number, half: number): Vec3[] =>
    [
      [toe, 3, -half] as const,
      [toe, up, -half * 0.7] as const,
      [toe, up, half * 0.7] as const,
      [toe, 3, half] as const,
    ].map((corner) => at(corner));
  const rings = [ring(-22, 30, 15), ring(12, 27, 19), ring(56, 9, 13)];
  const [heel = [], , toe = []] = rings;
  const bow: ReadonlyArray<readonly Vec3[]> =
    side === 'left'
      ? [
          [at([-14, 33, -14]), at([30, 25, 16])],
          [at([-14, 33, 14]), at([30, 25, -16])],
        ]
      : [[at([-16, 33, 0]), at([8, 38, 10]), at([22, 26, -8])]];
  return [
    ...tube(drafting, rings, GREEN_PEN),
    ...lid(drafting, heel, centroid(toe), GREEN_PEN),
    ...lid(drafting, toe, centroid(heel), GREEN_PEN),
    ...bow.flatMap((lace) =>
      inked({ ...drafting, inkWide: drafting.inkWide * 0.7 }, lace, BARE_PAPER),
    ),
  ];
}

/** One leg from the end of the hip to its ankle, its knee bent forward and out. */
function leg(drafting: Drafting, feet: Feet, side: Side): Quad[] {
  const way = wayOf(side);
  const hip = plus(hipOf(feet), [0, 0, way * HIP]);
  const ankle = ankleOf(feet, side);
  const run = minus(ankle, hip);
  const long = Math.hypot(...run);
  const axis = unit(run);
  // Square to the leg, as near to forward and out as that goes.
  const flat = cross(axis, unit(cross([1, 0.2, way * 0.55], axis)));
  const bent = Math.sqrt(Math.max(0, BONE ** 2 - (long / 2) ** 2));
  const knee = plus(plus(hip, times(run, 0.5)), times(unit(flat), bent));
  return inked(drafting, [hip, knee, ankle], GREEN_PEN);
}

/** Round the dot at its toe, `up` off the floor. */
const dotAt = (up: number): Vec3[] => [
  [62, up, -12],
  [62, up, 0],
  [74, up, 0],
  [74, up, -12],
];

/** What they are put together of, each by itself a line or two of the sheet. */
export type FeetPart = 'legs' | 'left-shoe' | 'right-shoe';

/** The feet that were drawn over its head: a hip, two legs, a shoe on each, and a dot at one toe. */
export function feetQuads(
  room: Room,
  feet: Feet,
  {
    pixel = FEET_PIXEL,
    thickOf = () => 1,
    drawn,
  }: Partial<Grown<Feet, FeetPart>> = {},
): Quad[] {
  const stands = placing(feet, pixel);
  const lies = drawn === undefined ? stands : placing(drawn.held, drawn.pixel);
  const part = (name: FeetPart, of: (drafting: Drafting) => Quad[]): Quad[] => {
    const thick = thickOf(name);
    if (thick === null) return [];
    const come = drawn?.comeOf(name) ?? 1;
    const place = onItsWay(stands, lies, come);
    return of({
      room,
      place: ([ahead, high, across]) => place([ahead * thick, high, across]),
      inkWide:
        INK_WIDE * (lerp(drawn?.pixel ?? pixel, pixel, come) / PIXEL) * 1.05,
    });
  };
  const hip = hipOf(feet);
  const [left, right] = [plus(hip, [0, 0, -HIP]), plus(hip, [0, 0, HIP])];
  // The dot jumps as they do.
  const jumps = (Math.abs(feet.leftUp) + Math.abs(feet.rightUp)) * 0.6;
  const [under, over] = [dotAt(jumps + 1), dotAt(jumps + 13)];
  return [
    ...part('left-shoe', (drafting) => shoe(drafting, feet, 'left')),
    ...part('right-shoe', (drafting) => shoe(drafting, feet, 'right')),
    ...part('legs', (drafting) => [
      ...inked(drafting, [left, plus(hip, [0, -7, 0]), right], GREEN_PEN),
      ...leg(drafting, feet, 'left'),
      ...leg(drafting, feet, 'right'),
      ...(feet.sit > 0.01
        ? []
        : [
            ...tube(drafting, [under, over], GREEN_PEN),
            ...lid(drafting, over, centroid(under), GREEN_PEN),
          ]),
    ]),
  ];
}
