import type { Ordinate } from '@/scene/shared/lib/plane';

import { cross, minus, plus, unit, type Vec3 } from '@/cube/entities/world';

/** One turn round a vessel, in metres in a thing's own frame: an oval about `[0, y, forth]`. */
export type Turn = Ordinate & {
  forth: number;
  /** Its half-axes, across the wall and out from it. */
  half: readonly [number, number];
  /** How far towards the rectangle about it the oval is drawn, 0 to 1. */
  square?: number;
  /** How far its back is raised and its front lowered, in metres. */
  fall?: number;
};

/** Where `turn` is `share` of the way round, from its right end towards its front; never behind the wall. */
function onTurn(
  { y, forth, half: [across, deep], square = 0, fall = 0 }: Turn,
  share: number,
): Vec3 {
  const angle = 2 * Math.PI * share;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const reach = 1 + square * (1 / Math.max(Math.abs(cos), Math.abs(sin)) - 1);
  return [
    cos * reach * across,
    y - fall * sin,
    Math.max(forth + sin * reach * deep, 0),
  ];
}

/**
 * The skin through `turns`, in metres, shaded as one curve: taken up the
 * outside, over the rim and down the inside, it faces out, up and in. A first
 * or last turn of no size closes it, and what lies flat on the wall is left
 * out.
 */
export function vesselFaces(turns: readonly Turn[], sides: number) {
  const at = (turn: number, side: number): Vec3 => {
    const held = turns[Math.min(Math.max(turn, 0), turns.length - 1)];
    if (held === undefined) throw new RangeError('A vessel needs a turn');
    return onTurn(held, ((side + sides) % sides) / sides);
  };
  const normalAt = (turn: number, side: number): Vec3 => {
    const along = minus(at(turn + 1, side), at(turn - 1, side));
    const around = minus(at(turn, side + 1), at(turn, side - 1));
    const square = cross(along, around);
    if (Math.hypot(...square) < 1e-9) return [0, turn === 0 ? -1 : 1, 0];
    return unit(square);
  };
  const faces = turns.slice(1).flatMap((_, turn) =>
    Array.from({ length: sides }, (__, side) => {
      const of = <T>(each: (turn: number, side: number) => T) =>
        [
          each(turn, side),
          each(turn + 1, side),
          each(turn + 1, side + 1),
          each(turn, side + 1),
        ] as const;
      const normals = of(normalAt);
      const [a, b, c, d] = normals;
      const sum = plus(plus(a, b), plus(c, d));
      return {
        corners: of(at),
        normals,
        normal: Math.hypot(...sum) < 1e-9 ? a : unit(sum),
      };
    }),
  );
  return faces.filter(({ corners }) =>
    corners.some((corner) => corner[2] > 1e-9),
  );
}
