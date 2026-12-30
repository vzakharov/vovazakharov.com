import type { RestroomScheme } from '@/cube/entities/theme';
import type { Quad, Vec3 } from '@/cube/entities/world';

import {
  BRUSHED,
  JET,
  oneOf,
  PLATED,
  PORCELAIN,
  shifted,
  type Tools,
  type Vary,
} from '../../tools';
import type { Bank, Stall } from '../model/bank';
import { longOf, midwayOf, PLASTER } from '../model/runs';

/** A stall's way in, in metres, and the leaf that hangs in it with light on every side. */
const WAY_IN = { wide: 0.62, gap: 0.014, foot: 0.2, head: 1.9 } as const;

/** How high the partitions stand, in metres, off their legs and to their rail. */
const BOARDS = { foot: 0.16, head: 1.98, thick: 0.024 } as const;

/** Which way along the wall a leaf reaches from its hinge: right of one on the left. */
const leafWay = ({ hinge }: Stall['door']): 1 | -1 =>
  hinge === 'left' ? 1 : -1;

/** The leaf of `door`, its hinge at 0 and its outer face at z 0. */
function leaf(
  { block, disc, panel }: Tools,
  door: Stall['door'],
  paint: number,
): Quad[] {
  const way = leafWay(door);
  const { thick } = BOARDS;
  const { gap, foot, head } = WAY_IN;
  const wide = WAY_IN.wide - 2 * gap;
  const middle = way * (gap + wide / 2);
  const free = middle + way * (wide / 2 - 0.055);
  const latch = 1.02;
  return [
    block([middle, foot, -thick], [wide, head - foot, thick], 'plastic', paint),
    // Where feet have kicked it open.
    panel(
      [middle - wide / 2 + 0.02, foot + 0.02, 0.001],
      [wide - 0.04, 0, 0],
      [0, 0.17, 0],
      'metal',
      BRUSHED,
    ),
    // The latch's dial tells whether somebody is in, and a pull under it.
    disc([free, latch, 0], 0.03, 0.012, 'metal', PLATED),
    panel(
      [free - 0.019, latch - 0.001, 0.0125],
      [0.038, 0, 0],
      [0, 0.015, 0],
      'plastic',
      door.angle === 0 ? 0xc0_18_14 : 0x20_8a_40,
    ),
    block([free, latch - 0.17, 0], [0.018, 0.11, 0.032], 'metal', PLATED),
    block(
      [free, latch - 0.03, -thick - 0.02],
      [0.05, 0.06, 0.02],
      'metal',
      BRUSHED,
    ),
    ...[foot + 0.16, head - 0.24].map((y) =>
      block([way * 0.012, y, -thick], [0.05, 0.08, 0.03], 'metal', PLATED),
    ),
  ].flat();
}

/** The boards between a bank's doors and at its ends, as `[from, to]` along the wall. */
function postsOf({ from, to, stalls }: Bank): Array<[number, number]> {
  const doors = stalls.map(({ door }) => door.midway).toSorted((a, b) => a - b);
  const half = WAY_IN.wide / 2;
  const starts = [from, ...doors.map((at) => at + half)];
  const ends = [...doors.map((at) => at - half), to];
  return starts.map((start, i) => [start, ends[i] ?? to]);
}

/** How far out of its wall and how high one stands on a pan's seat, in metres. */
export const PAN_SEAT = { out: 0.475, up: 0.442 } as const;

/** A pan with its cistern, `isLow` or high up the wall, its back on the wall and its middle at x 0. */
function toilet(
  { vessel, block, disc, panel }: Tools,
  vary: Vary,
  isLow: boolean,
): Quad[] {
  const seat = oneOf([JET, PORCELAIN, null], vary(1) ** 1.6);
  const [foot, tall] = isLow ? [0.4, 0.36] : [1.5, 0.32];
  return [
    vessel(
      [
        { y: 0, forth: 0.35, half: [0.115, 0.24], square: 0.3 },
        { y: 0.15, forth: 0.35, half: [0.1, 0.22] },
        { y: 0.28, forth: 0.41, half: [0.15, 0.24] },
        { y: 0.39, forth: 0.44, half: [0.185, 0.255] },
        { y: 0.4, forth: 0.45, half: [0.13, 0.19] },
        { y: 0.3, forth: 0.45, half: [0.11, 0.16] },
        { y: 0.2, forth: 0.42, half: [0.04, 0.06] },
      ],
      12,
      'plastic',
      PORCELAIN,
    ),
    // The water, and what joins the pan to the wall.
    panel(
      [-0.07, 0.25, 0.53],
      [0.14, 0, 0],
      [0, 0, -0.19],
      'plastic',
      0x5a_6c_6e,
    ),
    block([0, 0.16, 0], [0.18, 0.22, 0.24], 'plastic', PORCELAIN),
    seat === null
      ? []
      : vessel(
          [
            { y: 0.4, forth: 0.44, half: [0.19, 0.26] },
            { y: 0.422, forth: 0.44, half: [0.19, 0.26] },
            { y: 0.422, forth: 0.455, half: [0.12, 0.175] },
            { y: 0.39, forth: 0.455, half: [0.12, 0.175] },
          ],
          12,
          'plastic',
          seat,
        ),
    block([0, foot, 0.01], [0.38, tall, 0.16], 'plastic', PORCELAIN),
    block([0, foot + tall, 0], [0.4, 0.03, 0.18], 'plastic', PORCELAIN),
    isLow
      ? disc([0.1, foot + tall - 0.07, 0.17], 0.022, 0.02, 'metal', PLATED)
      : [
          block([0, 0.42, 0.05], [0.035, foot - 0.42, 0.035], 'metal', PLATED),
          block([0.17, 1.05, 0.12], [0.006, 0.5, 0.006], 'metal', PLATED),
          block([0.17, 0.98, 0.108], [0.03, 0.08, 0.03], 'plastic', JET),
        ].flat(),
  ].flat();
}

/** A roll of paper on its holder, on the partition at x 0 to its left. */
function paperRoll({ block, disc, panel }: Tools, vary: Vary): Quad[] {
  const left = 0.035 + 0.025 * vary(3);
  const hanging = 0.05 + 0.22 * vary(4) ** 2;
  const at = 0.72;
  const paper = 0xf0_ee_e6;
  return [
    block([0.035, at + 0.02, 0], [0.07, 0.03, 0.14], 'metal', PLATED),
    disc([0.07, at, 0.015], left, 0.11, 'paper', paper),
    disc([0.07, at, 0.005], 0.014, 0.13, 'metal', BRUSHED),
    panel(
      [0.07 + left, at - hanging, 0.125],
      [0, 0, -0.11],
      [0, hanging, 0],
      'paper',
      paper,
    ),
  ].flat();
}

/** A bin with a lid, or a brush in its pot, against the wall at `x`. */
const besidePan = ({ block, prism }: Tools, vary: Vary, x: number): Quad[] =>
  vary(5) < 0.4
    ? [
        block([x, 0, 0.12], [0.16, 0.42, 0.2], 'plastic', 0xb8_ba_b4),
        block([x, 0.42, 0.11], [0.17, 0.03, 0.22], 'plastic', BRUSHED),
      ].flat()
    : [
        prism([x, 0, 0.1], 0.045, 0.13, 'plastic', PORCELAIN),
        prism([x, 0.13, 0.1], 0.01, 0.24, 'plastic', PORCELAIN),
      ].flat();

const isRoomy = (stall: Stall): boolean => longOf(stall) > 1.2;

/** Where along the wall the middle of a stall's pan is, in metres: off the way in where the stall is wide. */
export const panAlong = (stall: Stall): number =>
  isRoomy(stall) ? stall.from + stall.to - stall.door.midway : midwayOf(stall);

/** What stands in one stall: a pan, paper and what is by them, and rails in a roomy one. */
function stallInside(tools: Tools, stall: Stall): Quad[] {
  const { from, to, vary, isForDrawing } = stall;
  const at = panAlong(stall);
  const bar = (a: Vec3, b: Vec3) => tools.beam(a, b, 0.032, 'metal', PLATED);
  return [
    shifted(toilet(tools, vary, isForDrawing || vary(2) < 0.6), [at, 0, 0]),
    shifted(paperRoll(tools, vary), [
      Math.max(from, at - 0.52) + 0.012,
      0,
      0.72,
    ]),
    besidePan(tools, vary, at + 0.3),
    isRoomy(stall)
      ? [
          bar([to - 0.06, 0.75, 0.2], [to - 0.06, 0.75, 0.95]),
          bar([at - 0.36, 0.95, 0.05], [at + 0.36, 0.95, 0.05]),
        ].flat()
      : [],
  ].flat();
}

/** A bank of stalls in its wall's frame, in metres from the wall's left end. */
export function stallsOf(
  tools: Tools,
  bank: Bank,
  [board, door]: RestroomScheme['stalls'],
): Quad[] {
  const { block } = tools;
  const { from, to, deep, stalls } = bank;
  const { foot, head, thick } = BOARDS;
  const tall = head - foot;
  /** How far out the partitions end, at the boards between the doors. */
  const front = deep - 0.03;
  /** How far out the rail along the front is, for those over the free ends to meet. */
  const railed = deep - 0.038;
  const freeEnds = [
    ...(from > PLASTER.from + 0.01 ? [from + thick / 2] : []),
    ...(to < PLASTER.to - 0.01 ? [to - thick / 2] : []),
  ];
  const between = stalls
    .map((stall) => stall.from)
    .filter((x) => x > from + 0.01);
  const rail = (middle: number, wide: number, z: number, out: number) =>
    block([middle, head, z], [wide, 0.045, out], 'metal', BRUSHED);
  return [
    // Partitions, each in a steel channel along its foot.
    [...between, ...freeEnds].flatMap((x) => [
      ...block([x, foot, 0], [thick, tall, front], 'plastic', board),
      ...block([x, foot, 0], [thick + 0.006, 0.02, front], 'metal', BRUSHED),
    ]),
    postsOf(bank).flatMap(([a, b]) => {
      const middle = (a + b) / 2;
      return [
        block([middle, foot, front], [b - a, tall, 0.03], 'plastic', board),
        // Steel edges either side of each way in, and a leg.
        ...[a + 0.006, b - 0.006].map((x) =>
          block(
            [x, foot, front - 0.002],
            [0.012, tall, 0.036],
            'metal',
            PLATED,
          ),
        ),
        block(
          [middle, 0, front],
          [Math.min(b - a, 0.07), foot, 0.03],
          'metal',
          PLATED,
        ),
      ].flat();
    }),
    rail(midwayOf(bank), longOf(bank), railed, 0.046),
    freeEnds.flatMap((x) => rail(x, 0.034, 0, railed)),
    stalls.flatMap((stall) => {
      const { midway, angle } = stall.door;
      const way = leafWay(stall.door);
      return [
        ...shifted(
          leaf(tools, stall.door, door),
          [midway - (way * WAY_IN.wide) / 2, 0, deep - 0.004],
          way * angle,
        ),
        ...stallInside(tools, stall),
      ];
    }),
  ].flat();
}
