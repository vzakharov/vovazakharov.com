import { cross3, scaled, type Vec3 } from '@/gpu/shared/view';

import type { Surface } from '@/cube/shared/lib/surface';
import {
  type Label,
  LABEL_LONG,
  type Patch,
  type Spot,
} from '@/cube/shared/matchbox-label';

import { MATCH, matchQuads } from './match';
import type { Lying } from './pose';
import { box, plus, type Quad, UP } from './quad';
import type { Room } from './room';

/**
 * The household box matches come in, in room sides of the floor it
 * lies on: 11 by 6.4 by 2.4 cm on floor 1.
 */
export const MATCHBOX = { long: 0.022, wide: 0.0128, tall: 0.0048 } as const;

/** How far each layer of the label's print stands over the one under it. */
const PRINT = 0.000_05;

const PAPER = {
  card: 0xb8_9a_6c,
  inside: 0xd8_c4_98,
  striker: 0x2c_16_12,
} as const;

/** How much of its length the drawer comes out by, all the way out. */
const DRAWN = 0.88;

/** How many matches lie side by side in the drawer, and how many of a box's a drawer shows at most. */
const ABREAST = 8;
const SHOWN = 2 * ABREAST;

/** How far out a matchbox's drawer is, 0 to 1. */
export type Drawn = { drawn: number };

/** How many matches a matchbox holds. */
export type Holding = { holds: number };

type Drawer = Drawn & Holding;

const SHUT: Drawer = { drawn: 0, holds: 0 };

/** The convex `patch` in fours of its corners, the last of them a triangle where one is left over. */
function inFours(patch: Patch): Array<readonly [Spot, Spot, Spot, Spot]> {
  const [first, ...rest] = patch;
  return rest.flatMap((a, i) => {
    const b = rest[i + 1];
    return i % 2 === 1 || b === undefined || first === undefined
      ? []
      : [[first, a, b, rest[i + 2] ?? b] as const];
  });
}

/** Where a matchbox is: its middle, the way its length runs and the way its label faces, unit and square. */
export type MatchboxAt = { centred: Vec3; lengthwise: Vec3; labelward: Vec3 };

export const lyingAt = ({ at, yaw }: Lying): MatchboxAt => ({
  centred: plus(at, scaled(UP, MATCHBOX.tall / 2)),
  lengthwise: [Math.cos(yaw), 0, Math.sin(yaw)],
  labelward: UP,
});

/**
 * A matchbox's quads in a frame where a room side is `side` long: a card
 * sleeve with its `label` up, a striker down each long side, and the drawer's
 * ends showing. The `drawer` comes out on along the box, open on the label's
 * side.
 */
export function matchboxQuads(
  { centred: centre, lengthwise: along, labelward: up }: MatchboxAt,
  side: number,
  room: Room,
  { paper, prints }: Label,
  { drawn, holds }: Drawer = SHUT,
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
    paper,
  );
  const out = drawn * DRAWN * 2 * l;
  /** A slab of the drawer between two places in the box's own frame. */
  const slab = (
    [a, b, c]: Vec3,
    [toA, toB, toC]: Vec3,
    paint: number,
  ): Quad[] =>
    box(
      at(a, b, c),
      [scaled(up, toB - b), scaled(along, toA - a), scaled(across, toC - c)],
      room,
      'paper',
      paint,
    );
  const [deep, broad, wall] = [0.8 * h, 0.94 * w, 0.06 * w];
  /** Where match `i` of the drawer's has its tail: in rows, one over another. */
  const lies = (i: number): Vec3 =>
    at(
      l + out - 2 * wall - MATCH.long * side,
      wall - deep + (Math.floor(i / ABREAST) + 0.5) * MATCH.head * side,
      (((i % ABREAST) + 0.5) / ABREAST - 0.5) * 2 * (broad - 1.5 * wall),
    );
  const drawer =
    out === 0
      ? []
      : [
          ...slab(
            [l, -deep, -broad],
            [l + out, -deep + wall, broad],
            PAPER.inside,
          ),
          ...slab(
            [l, -deep, -broad],
            [l + out, deep, wall - broad],
            PAPER.card,
          ),
          ...slab([l, -deep, broad - wall], [l + out, deep, broad], PAPER.card),
          ...slab(
            [l + out - wall, -deep, -broad],
            [l + out, deep, broad],
            PAPER.card,
          ),
          ...Array.from({ length: Math.min(holds, SHOWN) }, (_, i) =>
            matchQuads({ tail: lies(i), pointing: along }, side, room),
          ).flat(),
        ];
  return [
    ...sleeve,
    ...drawer,
    ...prints.flatMap(({ paint, patches }, i) => {
      const on = ([x, y]: Spot): Vec3 =>
        at((x / LABEL_LONG) * l, h + proud * (i + 1), y * w);
      return patches
        .flatMap((each) => inFours(each))
        .map(([a, b, c, d]) => patch([on(a), on(b), on(c), on(d)], up, paint));
    }),
    ...([1, -1] as const).flatMap((end) => {
      const [s, c] = [end * 0.94 * l, end * (w + proud)];
      const e = end * (l + proud) + (end === 1 ? out : 0);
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
