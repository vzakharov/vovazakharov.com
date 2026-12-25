import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { type Quad, times, type Vec3 } from '@/cube/entities/world';

import { moved } from '../lib/carry';
import { oneOf, type Tools, type Vary } from '../lib/tools';
import type { Bank, Stall } from '../model/restroom-plan';
import { ENDS } from '../model/restroom-runs';

export const PORCELAIN = 0xf4_f3_ec;
export const CHROME = 0xc4_c8_cc;
const STEEL = 0x8c_90_92;
const DARK = 0x12_13_15;

/** What a bank's boards are faced in: all dark enough for a sheet of paper to stand out on. */
const BOARDS = [
  0x2c_56_54, 0x6e_24_22, 0x5c_66_6a, 0x28_3c_60, 0x5a_62_34, 0x8a_5a_30,
  0x4a_3a_50,
] as const;

/** A stall's door in metres: how wide, and where on it things are. */
export const DOOR = {
  wide: 0.6,
  thick: 0.02,
  foot: 0.2,
  head: 1.94,
  latch: 1.02,
} as const;

/** How high the partitions stand, in metres, off their legs and to their rail. */
const BOARD = { foot: 0.2, head: 1.98, thick: 0.02 } as const;

/** `quads` moved `by` metres after a turn by `angle` about their upright. */
export const shifted = (
  quads: readonly Quad[],
  by: Vec3,
  angle?: number,
): Quad[] => moved(quads, times(by, 1 / ROOM_METRES), angle);

/** A door leaf hung at its frame's 0, reaching right of it for a hinge on the left, its outer face at z 0. */
function leaf(
  { block, disc, panel }: Tools,
  hinge: Stall['door']['hinge'],
  isShut: boolean,
  paint: number,
): Quad[] {
  const way = hinge === 'left' ? 1 : -1;
  const { wide, thick, foot, head, latch } = DOOR;
  const free = way * (wide - 0.06);
  return [
    block(
      [(way * wide) / 2, foot, -thick],
      [wide - 0.012, head - foot, thick],
      'plastic',
      paint,
    ),
    // The latch's dial tells whether somebody is in, and a pull under it.
    disc([free, latch, 0], 0.028, 0.012, 'metal', CHROME),
    panel(
      [free - 0.017, latch, 0.0125],
      [0.034, 0, 0],
      [0, 0.013, 0],
      'plastic',
      isShut ? 0xc0_18_14 : 0x20_8a_40,
    ),
    block([free, latch - 0.16, 0], [0.018, 0.1, 0.03], 'metal', CHROME),
    block(
      [free, latch - 0.03, -thick - 0.02],
      [0.05, 0.06, 0.02],
      'metal',
      STEEL,
    ),
    ...[0.36, head - 0.16].map((y) =>
      block(
        [way * 0.004, y, -thick - 0.004],
        [0.03, 0.09, 0.03],
        'metal',
        STEEL,
      ),
    ),
  ].flat();
}

/** A pan with its cistern, its back on the wall and its middle at x 0. */
function toilet({ vessel, block, disc, panel }: Tools, vary: Vary): Quad[] {
  const seat = oneOf([DARK, PORCELAIN, null], vary(1) ** 1.6);
  const cistern = oneOf(['low', 'high'], vary(2));
  const [foot, tall] = cistern === 'low' ? [0.4, 0.36] : [1.5, 0.32];
  return [
    vessel(
      [
        { y: 0, z: 0.35, rx: 0.115, rz: 0.24, square: 0.3 },
        { y: 0.15, z: 0.35, rx: 0.1, rz: 0.22 },
        { y: 0.28, z: 0.41, rx: 0.15, rz: 0.24 },
        { y: 0.39, z: 0.44, rx: 0.185, rz: 0.255 },
        { y: 0.4, z: 0.45, rx: 0.13, rz: 0.19 },
        { y: 0.3, z: 0.45, rx: 0.11, rz: 0.16 },
        { y: 0.2, z: 0.42, rx: 0.04, rz: 0.06 },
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
      'glass',
      0x3a_4a_4c,
    ),
    block([0, 0.16, 0], [0.18, 0.22, 0.24], 'plastic', PORCELAIN),
    seat === null
      ? []
      : vessel(
          [
            { y: 0.4, z: 0.44, rx: 0.19, rz: 0.26 },
            { y: 0.422, z: 0.44, rx: 0.19, rz: 0.26 },
            { y: 0.422, z: 0.455, rx: 0.12, rz: 0.175 },
            { y: 0.39, z: 0.455, rx: 0.12, rz: 0.175 },
          ],
          12,
          'plastic',
          seat,
        ),
    block([0, foot, 0.01], [0.38, tall, 0.16], 'plastic', PORCELAIN),
    block([0, foot + tall, 0], [0.4, 0.03, 0.18], 'plastic', PORCELAIN),
    cistern === 'low'
      ? disc([0.1, foot + tall - 0.07, 0.17], 0.022, 0.02, 'metal', CHROME)
      : [
          block([0, 0.42, 0.05], [0.035, foot - 0.42, 0.035], 'metal', CHROME),
          block([0.17, 1.05, 0.12], [0.006, 0.5, 0.006], 'metal', CHROME),
          block([0.17, 0.98, 0.108], [0.03, 0.08, 0.03], 'plastic', DARK),
        ].flat(),
  ].flat();
}

/** A roll of paper on its holder, on the partition at x 0 to its left. */
function paperRoll({ block, disc, panel }: Tools, vary: Vary): Quad[] {
  const left = 0.035 + 0.025 * vary(3);
  const hanging = 0.05 + 0.22 * vary(4) ** 2;
  const at = 0.72;
  return [
    block([0.035, at + 0.02, 0], [0.07, 0.03, 0.14], 'metal', CHROME),
    disc([0.07, at, 0.015], left, 0.11, 'paper', 0xf0_ee_e6),
    disc([0.07, at, 0.005], 0.014, 0.13, 'metal', STEEL),
    panel(
      [0.07 + left, at - hanging, 0.125],
      [0, 0, -0.11],
      [0, hanging, 0],
      'paper',
      0xf0_ee_e6,
    ),
  ].flat();
}

/** What stands in one stall, a pan and what is by it. */
function inside(tools: Tools, stall: Stall): Quad[] {
  const { from, to, vary, door } = stall;
  const { block, prism, beam } = tools;
  // The pan is off the way in where the stall is wide.
  const at = to - from < 1.2 ? (from + to) / 2 : from + to - door.at;
  const rail: Vec3 = [to - 0.06, 0.75, 0.2];
  return [
    shifted(toilet(tools, vary), [at, 0, 0]),
    shifted(paperRoll(tools, vary), [
      Math.max(from, at - 0.52) + 0.01,
      0,
      0.72,
    ]),
    vary(5) < 0.4
      ? [
          block([at + 0.31, 0, 0.12], [0.16, 0.42, 0.2], 'plastic', 0xb8_ba_b4),
          block([at + 0.31, 0.42, 0.11], [0.17, 0.03, 0.22], 'plastic', STEEL),
        ].flat()
      : [
          prism([at + 0.3, 0, 0.1], 0.045, 0.13, 'plastic', PORCELAIN),
          prism([at + 0.3, 0.13, 0.1], 0.01, 0.24, 'plastic', PORCELAIN, {
            sides: 4,
          }),
        ].flat(),
    to - from < 1.2
      ? []
      : [
          beam(rail, [rail[0], rail[1], 0.95], 0.032, 'metal', CHROME),
          beam(
            [at - 0.36, 0.95, 0.05],
            [at + 0.36, 0.95, 0.05],
            0.032,
            'metal',
            CHROME,
          ),
        ].flat(),
  ].flat();
}

/** The boards between a bank's doors and at its ends, as `[from, to]` along the wall. */
function pilasters({ from, to, stalls }: Bank): Array<[number, number]> {
  const doors = stalls.map(({ door }) => door.at).toSorted((a, b) => a - b);
  const edges = [
    from,
    ...doors.flatMap((at) => [at - DOOR.wide / 2, at + DOOR.wide / 2]),
    to,
  ];
  return Array.from({ length: doors.length + 1 }, (_, i) => [
    edges[2 * i] ?? from,
    edges[2 * i + 1] ?? to,
  ]);
}

/** Where along the wall a door's hinge is. */
export const hingeOf = ({ door: { at, hinge } }: Stall): number =>
  at + (hinge === 'left' ? -1 : 1) * (DOOR.wide / 2);

/** A bank of stalls in its wall's frame, in metres from the wall's left end. */
export function stallsOf(tools: Tools, bank: Bank): Quad[] {
  const { block } = tools;
  const { from, to, deep, stalls, vary } = bank;
  const paint = oneOf(BOARDS, vary(0));
  // The doors are now and then faced unlike the rest.
  const doors = vary(1) < 0.3 ? oneOf(BOARDS, vary(2)) : paint;
  const { foot, head, thick } = BOARD;
  const board = (x: number) =>
    block([x, foot, 0], [thick, head - foot, deep - 0.03], 'plastic', paint);
  const freeEnds = [
    ...(from > ENDS.from + 0.01 ? [from + thick / 2] : []),
    ...(to < ENDS.to - 0.01 ? [to - thick / 2] : []),
  ];
  const between = stalls
    .map((stall) => stall.from)
    .filter((x) => x > from + 0.01);
  return [
    [...between, ...freeEnds].flatMap(board),
    pilasters(bank).flatMap(([a, b]) => {
      const [middle, wide] = [(a + b) / 2, b - a];
      return [
        block(
          [middle, foot - 0.06, deep - 0.03],
          [wide, head - foot + 0.06, 0.03],
          'plastic',
          paint,
        ),
        block(
          [middle, 0, deep - 0.03],
          [Math.min(wide, 0.09), foot - 0.06, 0.03],
          'metal',
          STEEL,
        ),
      ].flat();
    }),
    block(
      [(from + to) / 2, head, deep - 0.035],
      [to - from, 0.035, 0.04],
      'metal',
      STEEL,
    ),
    freeEnds.flatMap((x) =>
      block([x, head, 0], [0.03, 0.035, deep - 0.035], 'metal', STEEL),
    ),
    stalls.flatMap((stall) => {
      const { angle, hinge } = stall.door;
      const isLeft = hinge === 'left';
      return [
        ...shifted(
          leaf(tools, hinge, angle === 0, doors),
          [hingeOf(stall), 0, deep],
          isLeft ? angle : -angle,
        ),
        ...inside(tools, stall),
      ];
    }),
  ].flat();
}
