import {
  cross,
  type CubeCell,
  dot,
  scaled,
  type Vec3,
} from '@/island/shared/globe';
import { tileCap, type TileKeyed } from '@/island/entities/terrain';

import type { StandingIn } from '../tile-tenants';

/** Floats each tile takes in `StandInCover.planes`: four planes of four. */
export const TILE_PLANE_FLOATS = 16;

/** A tile a frame draws. */
export type ShownTile = TileKeyed<CubeCell> & StandingIn;

/**
 * Where a frame draws a stand-in, as tiles bounded by the four planes through
 * the planet's centre their sides lie in: each plane its inward unit normal
 * and in `w` that normal's dot with the eye, so a point `about` metres from
 * the eye lies inside where `dot(about, n) + w ≥ 0` for all four. The stand-ins
 * come first, then the finer tiles drawn over part of one, which are holes in
 * it.
 */
export type StandInCover = {
  readonly planes: Float32Array<ArrayBuffer>;
  readonly standIns: number;
  readonly holes: number;
};

const within = (fine: CubeCell, coarse: CubeCell) => {
  const shift = fine.level - coarse.level;
  return (
    shift > 0 &&
    fine.face === coarse.face &&
    fine.x >> shift === coarse.x &&
    fine.y >> shift === coarse.y
  );
};

/** The tile's four side planes, inward, about `eye` (metres from the centre). */
function sidePlanes(key: CubeCell, eye: Vec3): number[] {
  const { centre, border } = tileCap(key);
  const [ws, es, wn, en] = border;
  if (
    ws === undefined ||
    es === undefined ||
    wn === undefined ||
    en === undefined
  ) {
    throw new Error('tileCap: a tile has four corners');
  }
  const sides: ReadonlyArray<readonly [Vec3, Vec3]> = [
    [ws, wn],
    [es, en],
    [ws, es],
    [wn, en],
  ];
  return sides.flatMap(([a, b]) => {
    const side = cross(a, b);
    const n = scaled(side, Math.sign(dot(side, centre)) / Math.hypot(...side));
    return [...n, dot(n, eye)];
  });
}

/** The stand-ins of `tiles` and the holes finer tiles make in them, about `eye`. */
export function standInCover(
  tiles: readonly ShownTile[],
  eye: Vec3,
): StandInCover {
  const standIns = tiles.filter(({ standsIn }) => standsIn);
  const holes = tiles.filter(
    ({ key, standsIn }) =>
      !standsIn && standIns.some((coarse) => within(key, coarse.key)),
  );
  return {
    planes: Float32Array.from(
      [...standIns, ...holes].flatMap(({ key }) => sidePlanes(key, eye)),
    ),
    standIns: standIns.length,
    holes: holes.length,
  };
}
