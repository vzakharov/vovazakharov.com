import { clamp01, lerp } from '@/scene/shared/lib/ease';
import type { Centred } from '@/scene/shared/lib/plane';

import {
  blended,
  cross,
  dot,
  minus,
  plus,
  type Quad,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';
import { about } from '@/cube/features/happenings';

import { HER_INK } from '../config/ink';
import {
  carried,
  hoopAt,
  hose,
  type Lain,
  lainOn,
  type Loop,
  rounded,
  spotOn,
} from './loops';
import { type Flat, lineOf, thinned } from './pens';
import {
  type Bearing,
  footMoving,
  footOff,
  hipsMoving,
  type Side,
} from './pose';
import { type Drafting, type Moving, penned, type Spot } from './surface';
import { TRAINER_DEEP } from './trainers';

/** How far back something so deep is, for her trainers to be what is flat against whatever she kicks. */
const backOf = (deep: number): number => Math.min(0, TRAINER_DEEP - deep);

/** A ring of the purple between two points of its outline. */
const across = ([ax, ay]: Flat, [bx, by]: Flat, deep: number): Loop => {
  const at: Vec3 = [(ax + bx) / 2, (ay + by) / 2, backOf(deep)];
  return {
    at,
    aside: [(bx - ax) / 2, (by - ay) / 2, 0],
    deep: [0, 0, deep],
    drawn: at,
  };
};

/** Her left leg on the sheet, from the ankle up, the arch over, and the right leg down. */
const LEFT_LEG: readonly Loop[] = [
  across([287, 1446], [495, 1424], 66),
  across([285, 1375], [474, 1368], 66),
  across([285, 1305], [451, 1310], 66),
  across([291, 1235], [434, 1240], 64),
  across([289, 1150], [425, 1185], 64),
];
const ARCH: readonly Loop[] = [
  across([282, 1040], [424, 1152], 66),
  across([372, 993], [500, 1112], 62),
  across([480, 984], [545, 1096], 60),
  across([600, 978], [590, 1082], 60),
  across([745, 964], [630, 1082], 64),
];
const RIGHT_LEG: readonly Loop[] = [
  across([792, 1060], [640, 1120], 64),
  across([820, 1140], [651, 1190], 64),
  across([838, 1215], [663, 1265], 64),
  across([850, 1295], [676, 1330], 66),
  across([855, 1392], [690, 1388], 66),
  across([846, 1420], [722, 1428], 62),
];

/** The peak that stands on one shoulder, and the spike that runs down into one trainer. */
const PEAK: readonly Loop[] = [
  hoopAt([720, 985], 38, 40),
  hoopAt([714, 945], 29, 30),
  hoopAt([708, 920], 19, 20),
  hoopAt([706, 907], 8, 8),
];
const SPIKE = hose([
  [750, 1405, 27, 28],
  [754, 1450, 19, 36],
  [757, 1480, 12, 43],
  [757, 1492, 5, 50],
]);

const DRAWN: readonly Loop[] = [...LEFT_LEG, ...ARCH, ...RIGHT_LEG];
const LOOPS = DRAWN.length;

/** Where a pen is from `from` to `to`, both of them on something round: at each of its loops on the way too, since it bends there. */
function overLoops(from: Lain, to: Lain): Lain[] {
  const [low, high] = [from.along, to.along].toSorted((a, b) => a - b);
  const between = Array.from({ length: LOOPS }, (_, loop) => loop)
    .filter((loop) => loop > (low ?? 0) && loop < (high ?? 0))
    .map(
      (along): Lain => ({
        along,
        across: lerp(
          from.across,
          to.across,
          (along - from.along) / (to.along - from.along),
        ),
      }),
    );
  return [...(from.along < to.along ? between : between.toReversed()), to];
}

/** How the purple was gone over and over, by where on it each place of that lies. */
const GONE_OVER = [
  thinned(lineOf('legs'), 120),
  thinned(lineOf('left-edge'), 46),
  thinned(lineOf('right-inseam'), 46),
].map((line) => {
  const lain = line.map((point) => lainOn(DRAWN, point));
  return lain.flatMap((to, i) => overLoops(lain[i - 1] ?? to, to));
});

/** The least turn that takes the way `from` to the way `to`, both of length 1. */
function leastTurn(from: Vec3, to: Vec3): (way: Vec3) => Vec3 {
  const axis = cross(from, to);
  const sine = Math.hypot(...axis);
  return sine < 1e-6
    ? (way) => way
    : about(times(axis, 1 / sine), Math.atan2(sine, dot(from, to)));
}

/** How far a leg shorter than it was drawn bulges, by how much shorter it is, and no more than so many pixels. */
const BULGE = 1.15;
const MOST_BULGE = 190;

/** `loops` of a leg, from its ankle up, as the ankle goes off by `foot` and the top of it with the hips. */
function legged(
  loops: readonly Loop[],
  foot: Vec3,
  hips: Moving,
  side: Side,
): Loop[] {
  const [ankle, top] = [loops[0], loops.at(-1)];
  if (!ankle || !top) return [];
  const length = (a: Vec3, b: Vec3) => Math.hypot(...minus(a, b));
  const whole = length(ankle.at, top.at);
  const short = whole - length(plus(ankle.at, foot), hips(top.at));
  const bulge = Math.min(MOST_BULGE, Math.max(0, short) * BULGE);
  const knee: Vec3 = [side === 'left' ? -bulge * 0.35 : bulge * 0.35, 0, bulge];
  const middles = loops.map(({ at }): Vec3 => {
    const share = clamp01(length(ankle.at, at) / whole);
    return plus(
      blended(plus(at, foot), hips(at), share),
      times(knee, Math.sin(Math.PI * share)),
    );
  });
  const runOf = (row: readonly Vec3[], nth: number): Vec3 => {
    const [from, to] = [row[Math.max(0, nth - 1)], row[nth + 1] ?? row[nth]];
    return from && to ? unit(minus(to, from)) : [0, -1, 0];
  };
  const were = loops.map(({ at }) => at);
  return loops.map((loop, nth) => {
    const turn = leastTurn(runOf(were, nth), runOf(middles, nth));
    return {
      ...loop,
      at: middles[nth] ?? loop.at,
      aside: turn(loop.aside),
      deep: turn(loop.deep),
    };
  });
}

/** The cuff's own slant, of what its trainer's is. */
const CUFF_GIVES = 0.25;

/** How deep a cuff is, and how proud of it its black is. */
const CUFF_DEEP = 74;
const PROUD = 2;

type Cuff = Centred<Flat> & {
  halfWide: number;
  tilted: number;
  overPurple: readonly [from: number, to: number];
};

const CUFFS: Readonly<Record<Side, Cuff>> = {
  left: {
    centre: [395, 1440],
    halfWide: 118,
    tilted: -0.119,
    overPurple: [-0.9, 0.82],
  },
  right: {
    centre: [789, 1421],
    halfWide: 106,
    tilted: -0.184,
    overPurple: [-0.68, 0.62],
  },
};

/** The bright band round an ankle, gone nearly black wherever it is over purple. */
function cuffed(drafting: Drafting, pose: Bearing, side: Side): Quad[] {
  const { centre, halfWide, tilted, overPurple } = CUFFS[side];
  const gives =
    (side === 'left' ? 0.488 - pose.leftTip : pose.rightTip) * CUFF_GIVES;
  const turn = tilted + gives;
  const band = [-13, 13].map((down): Loop => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return {
      at: [
        centre[0] - sin * down,
        centre[1] + cos * down,
        backOf(CUFF_DEEP + PROUD),
      ],
      aside: [cos * halfWide, sin * halfWide, 0],
      deep: [0, 0, CUFF_DEEP],
      drawn: [centre[0], centre[1], 0],
    };
  });
  const loops = band.map((loop) =>
    carried(loop, (point) => plus(point, footOff(pose, side))),
  );
  const over = [0, 0.12, 0.35, 0.65, 0.88, 1].map((share) =>
    lerp(overPurple[0], overPurple[1], share),
  );
  const black = [true, false].map((isNear) =>
    over.flatMap((off) =>
      spotOn(loops, { along: 0.5, across: off }, isNear, PROUD),
    ),
  );
  return [
    ...rounded(drafting, loops, HER_INK.cuff),
    ...black.flatMap((spots) =>
      penned(drafting, spots, 27, HER_INK.cuffOnPurple),
    ),
  ];
}

/** The purple, as she holds herself: two fat legs and the arch they meet in. */
function purpleOf(pose: Bearing): Loop[] {
  const hips = hipsMoving(pose);
  const [first, last] = [ARCH[0], ARCH.at(-1)];
  const left = legged(
    first ? [...LEFT_LEG, first] : LEFT_LEG,
    footOff(pose, 'left'),
    hips,
    'left',
  );
  const right = legged(
    last ? [...RIGHT_LEG.toReversed(), last] : RIGHT_LEG,
    footOff(pose, 'right'),
    hips,
    'right',
  ).toReversed();
  return [
    ...left.slice(0, -1),
    ...ARCH.map((loop) => carried(loop, hips)),
    ...right.slice(1),
  ];
}

/** The dark bumps the neck makes where it was drawn over the purple, each by its ends and how thick it is. */
const BUMPS: ReadonlyArray<readonly [readonly Lain[], number]> = [
  [[lainOn(ARCH, [478, 993]), lainOn(ARCH, [496, 993])], 22],
  [[lainOn(ARCH, [512, 997]), lainOn(ARCH, [541, 995])], 27],
];

/** What of a line is gone over on the far side too: a stretch of so many of its places, one of so many. */
const FAR_SIDE = { stretch: 7, oneOf: 4 } as const;

const FAR_OVER = GONE_OVER.map((line) =>
  Array.from({ length: Math.ceil(line.length / FAR_SIDE.stretch) }, (_, nth) =>
    line.slice(nth * FAR_SIDE.stretch, (nth + 1) * FAR_SIDE.stretch),
  ).filter((_, nth) => nth % FAR_SIDE.oneOf === 0),
);

/** Her trousers, which are all the body she has. */
export function trousers(drafting: Drafting, pose: Bearing): Quad[] {
  const loops = purpleOf(pose);
  const hips = hipsMoving(pose);
  const over = (strokes: ReadonlyArray<readonly Lain[]>, isNear: boolean) =>
    strokes.flatMap((stroke) =>
      penned(
        drafting,
        stroke.flatMap((lain): Spot[] => spotOn(loops, lain, isNear)),
        9,
        HER_INK.purpleAgain,
      ),
    );
  return [
    ...rounded(drafting, loops, HER_INK.purple),
    ...rounded(
      drafting,
      PEAK.map((loop) => carried(loop, hips)),
      HER_INK.purple,
    ),
    ...rounded(
      drafting,
      SPIKE.map((loop) => carried(loop, footMoving(pose, 'right'))),
      HER_INK.purple,
    ),
    ...over(GONE_OVER, true),
    ...over(FAR_OVER.flat(), false),
    ...BUMPS.flatMap(([ends, thick]) =>
      penned(
        drafting,
        ends.flatMap((lain) =>
          spotOn(
            ARCH.map((loop) => carried(loop, hips)),
            lain,
            true,
            3,
          ),
        ),
        thick,
        HER_INK.skinOnPurple,
      ),
    ),
    ...cuffed(drafting, pose, 'left'),
    ...cuffed(drafting, pose, 'right'),
  ];
}
