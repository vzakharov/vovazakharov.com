import {
  cross,
  minus,
  plus,
  type Quad,
  unit,
  type Vec3,
} from '@/cube/entities/world';

/**
 * One turn round a vessel, in metres in a thing's own frame: an oval of
 * half-axes `rx` and `rz` round `[0, y, z]`.
 */
export type Turn = {
  y: number;
  z: number;
  rx: number;
  rz: number;
  /** How far towards the rectangle about it the oval is drawn, 0 to 1. */
  square?: number;
  /** How far its back is raised and its front lowered, in metres. */
  tilt?: number;
};

/** Where `turn` is `share` of the way round, from its right end towards its front; never behind the wall. */
function onTurn(
  { y, z, rx, rz, square = 0, tilt = 0 }: Turn,
  share: number,
): Vec3 {
  const angle = 2 * Math.PI * share;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const out = 1 + square * (1 / Math.max(Math.abs(cos), Math.abs(sin)) - 1);
  return [cos * out * rx, y - tilt * sin, Math.max(z + sin * out * rz, 0)];
}

const lengthOf = (a: Vec3): number => Math.hypot(...a);

/**
 * The skin through `turns`, in metres, shaded as one curve: taken up the
 * outside, over the rim and down the inside, it faces out, up and in. A first
 * or last turn of no size closes it, and what lies flat on the wall is left
 * out.
 */
export function vesselFaces(
  turns: readonly Turn[],
  sides: number,
): Array<Required<Pick<Quad, 'corners' | 'normal' | 'normals'>>> {
  const at = (turn: number, side: number): Vec3 => {
    const held = turns[Math.min(Math.max(turn, 0), turns.length - 1)];
    if (held === undefined) throw new RangeError('A vessel needs a turn');
    return onTurn(held, ((side + sides) % sides) / sides);
  };
  const normalAt = (turn: number, side: number): Vec3 => {
    const along = minus(at(turn + 1, side), at(turn - 1, side));
    const around = minus(at(turn, side + 1), at(turn, side - 1));
    const square = cross(along, around);
    if (lengthOf(square) < 1e-9) return [0, turn === 0 ? -1 : 1, 0];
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
        normal: lengthOf(sum) < 1e-9 ? a : unit(sum),
      };
    }),
  );
  return faces.filter(({ corners }) => corners.some(([, , z]) => z > 1e-9));
}
