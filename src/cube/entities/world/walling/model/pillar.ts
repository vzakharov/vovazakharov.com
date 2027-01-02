import { cross3, unit3, type Vec3 } from '@/gpu/shared/view';

import type { Column } from '@/cube/shared/lib/column';
import { CEILING_HEIGHT, METRE } from '@/cube/shared/lib/room-shape';
import type { Sides } from '@/cube/shared/lib/sides';

import { minus, type Quad, type Room } from '../../room';
import { footprint, placed, slabHeight } from '../../setting';
import { quarterAt, type Slants } from '../../wall';
import { pillaredCorners, postsIn } from './partition';

/** Where a column that flares begins to, where it has flared, and in how many steps. */
const FLARE = { from: 1.5 * METRE, to: 2.14 * METRE, steps: 4 } as const;

/** How far out a column is at a height, in room sides. */
type Ring = readonly [height: number, half: number];

/** The heights a column's faces go between, from `foot` up. */
function ringsOf({ halfWide, flares }: Column, foot: number): Ring[] {
  if (flares === 0)
    return [
      [foot, halfWide],
      [CEILING_HEIGHT, halfWide],
    ];
  const { from, to, steps } = FLARE;
  return [
    [foot, halfWide],
    ...Array.from({ length: steps + 1 }, (_, step): Ring => {
      const share = step / steps;
      return [from + (to - from) * share, halfWide + flares * share * share];
    }),
    [CEILING_HEIGHT, halfWide + flares],
  ];
}

/** A way out from a column's middle, from its room's first side to the next. */
type Out = readonly [number, number];

/** The points round a quarter of a column a unit out, a face between each two. */
const roundOf = ({ quarterFaces }: Column): readonly Out[] =>
  quarterFaces === 0
    ? [
        [1, 0],
        [1, 1],
        [0, 1],
      ]
    : Array.from({ length: quarterFaces + 1 }, (_, nth) => {
        const turn = (Math.PI / 2) * (nth / quarterFaces);
        return [Math.cos(turn), Math.sin(turn)];
      });

/**
 * The quarter of a pillar standing in each corner of `room`, shaped as
 * `column`: the faces of each that look into the room. Four rooms' quarters
 * make one pillar on their shared corner, each lit by its own room. A corner
 * left with no wall has none, and the middle of a wall where a slanted one ends
 * on nothing has its room's half of one. They stand from `foot` up, and none in
 * a corner that is `clear`.
 */
export function pillars(
  slants: Slants,
  eye: Room,
  room: Room,
  column: Column,
  foot: number,
  clear: Sides,
): Quad[] {
  if (column.halfWide <= 0) return [];
  const { east, south, roomSide: side } = footprint(eye, room);
  const floorY = slabHeight(eye.n, room.n);
  const square = {
    room,
    placed: placed(eye, room),
    slants,
    footOf: () => foot,
  };
  const held = pillaredCorners(square).filter((corner) => !clear[corner]);
  const rings = ringsOf(column, foot);
  const round = roundOf(column);
  const quarters = held.flatMap((corner) => {
    const { qx, qy } = quarterAt(corner);
    const inX = 1 - 2 * qx;
    const inZ = 1 - 2 * qy;
    const at = ([out, along]: Out, ring: Ring): Vec3 => [
      east + (qx + inX * out * ring[1]) * side,
      floorY + ring[0] * side,
      south + (qy + inZ * along * ring[1]) * side,
    ];
    const outward = ([out, along]: Out): Vec3 => [inX * out, 0, inZ * along];
    return round.slice(1).flatMap((second, nth) => {
      const first = round[nth];
      if (first === undefined) return [];
      // Of two corners side by side, one goes round the other way.
      const [from, to] = inX === inZ ? [first, second] : [second, first];
      const [one, other] = [outward(from), outward(to)];
      return rings.slice(1).flatMap((top, below): Quad[] => {
        const ring = rings[below];
        if (ring === undefined) return [];
        const low = at(from, ring);
        const high = at(from, top);
        const next = at(to, ring);
        return [
          {
            corners: [low, high, at(to, top), next],
            normal: unit3(cross3(minus(high, low), minus(next, low))),
            ...(column.quarterFaces > 0 && {
              normals: [one, one, other, other],
            }),
            room,
            surface: 'trim',
          },
        ];
      });
    });
  });
  return [...quarters, ...postsIn(square, column.halfWide)];
}
