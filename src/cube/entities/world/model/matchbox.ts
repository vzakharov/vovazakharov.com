import { cross3, scaled, type Vec3 } from '@/gpu/shared/view';

import type { Surface } from '@/cube/shared/lib/surface';

import { box, plus, type Quad, UP } from './quad';
import type { InRoomOf, Room } from './room';

/**
 * The household box a hundred matches come in, in room sides of the floor it
 * lies on: 11 by 6.4 by 2.4 cm on floor 1.
 */
export const MATCHBOX = { long: 0.022, wide: 0.0128, tall: 0.0048 } as const;

/** How far each layer of the label's print stands over the one under it. */
const PRINT = 0.00008;

const PAPER = {
  red: 0xa8_14_10,
  cream: 0xe8_d6_a4,
  yellow: 0xf4_b4_1c,
  orange: 0xe2_50_10,
  card: 0xb8_9a_6c,
  striker: 0x2c_16_12,
} as const;

/** A place on the label, from its middle: along the box and up the print, as shares of its half sides. */
type Spot = readonly [along: number, up: number];

/** A patch of the label's print: its four corners, counter-clockwise, and its layer. */
type Patch = {
  corners: readonly [Spot, Spot, Spot, Spot];
  paint: number;
  layer: number;
};

const bar = (from: Spot, to: Spot, paint: number, layer: number): Patch => ({
  corners: [from, [to[0], from[1]], to, [from[0], to[1]]],
  paint,
  layer,
});

/** A pointed leaf: its foot, how far it bulges to each side and where, and its tip. */
const leaf = (
  [x, foot]: Spot,
  [bulge, at]: Spot,
  tip: Spot,
  paint: number,
  layer: number,
): Patch => ({
  corners: [[x, foot], [x + bulge, at], tip, [x - bulge, at]],
  paint,
  layer,
});

/** The label: a red field in a cream border, and on it a match alight. */
const LABEL: readonly Patch[] = [
  bar([-0.9, -0.84], [0.9, 0.84], PAPER.red, 1),
  // The rules either side of the picture, where a maker's name would run.
  bar([-0.76, -0.56], [-0.5, 0.56], PAPER.cream, 2),
  bar([0.5, -0.56], [0.76, 0.56], PAPER.cream, 2),
  bar([-0.05, -0.7], [0.05, 0.02], PAPER.cream, 2),
  leaf([0, -0.3], [0.26, 0.06], [0.04, 0.76], PAPER.yellow, 3),
  leaf([0, -0.22], [0.13, 0.02], [-0.02, 0.4], PAPER.orange, 4),
];

/**
 * A matchbox lying label up in its room, in the room's frame: the middle of
 * its underside, and which way its length points.
 */
export type Lying = InRoomOf & { at: Vec3; yaw: number };

/** Where a matchbox is: its middle, the way its length runs and the way its label faces, unit and square. */
export type MatchboxAt = { centre: Vec3; along: Vec3; up: Vec3 };

export const lyingAt = ({ at, yaw }: Lying): MatchboxAt => ({
  centre: plus(at, scaled(UP, MATCHBOX.tall / 2)),
  along: [Math.cos(yaw), 0, Math.sin(yaw)],
  up: UP,
});

/**
 * A matchbox's quads in a frame where a room side is `side` long: a card
 * sleeve with its label up, a striker down each long side, and the drawer's
 * ends showing.
 */
export function matchboxQuads(
  { centre, along, up }: MatchboxAt,
  side: number,
  room: Room,
): Quad[] {
  const across = cross3(up, along);
  const [l, w, h] = [
    (MATCHBOX.long / 2) * side,
    (MATCHBOX.wide / 2) * side,
    (MATCHBOX.tall / 2) * side,
  ];
  // Along the box, up out of the label, and across it, up the print.
  const at = (a: number, b: number, c: number): Vec3 =>
    plus(
      centre,
      plus(plus(scaled(along, a), scaled(up, b)), scaled(across, c)),
    );
  const patch = (
    corners: Quad['corners'],
    normal: Vec3,
    paint: number,
    surface: Surface = 'paper',
  ): Quad => ({ corners, normal, room, surface, paint });
  const proud = PRINT * side;
  const sleeve = box(
    at(-l, -h, -w),
    [scaled(up, 2 * h), scaled(along, 2 * l), scaled(across, 2 * w)],
    room,
    'paper',
    PAPER.cream,
  );
  return [
    ...sleeve,
    ...LABEL.map(({ corners: [a, b, c, d], paint, layer }) => {
      const on = ([x, y]: Spot): Vec3 => at(x * l, h + proud * layer, y * w);
      return patch([on(a), on(b), on(c), on(d)], up, paint);
    }),
    ...([1, -1] as const).flatMap((end) => {
      const [s, c] = [end * 0.94 * l, end * (w + proud)];
      const e = end * (l + proud);
      return [
        patch(
          [
            at(s, -0.7 * h, c),
            at(-s, -0.7 * h, c),
            at(-s, 0.7 * h, c),
            at(s, 0.7 * h, c),
          ],
          scaled(across, end),
          PAPER.striker,
          'rubber',
        ),
        patch(
          [
            at(e, -0.72 * h, end * -0.9 * w),
            at(e, -0.72 * h, end * 0.9 * w),
            at(e, 0.72 * h, end * 0.9 * w),
            at(e, 0.72 * h, end * -0.9 * w),
          ],
          scaled(along, end),
          PAPER.card,
        ),
      ];
    }),
  ];
}
