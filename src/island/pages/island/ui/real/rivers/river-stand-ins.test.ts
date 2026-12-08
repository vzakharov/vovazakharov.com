import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type CubeCell,
  R,
  scaled,
  sub,
  type Vec3,
} from '@/island/shared/globe';
import { tileCap } from '@/island/entities/terrain';

import { standInCover, TILE_PLANE_FLOATS } from './river-stand-ins';

const coarse: CubeCell = { face: 'px', level: 9, x: 300, y: 200 };
const child = (dx: number, dy: number): CubeCell => ({
  face: 'px',
  level: 10,
  x: 2 * coarse.x + dx,
  y: 2 * coarse.y + dy,
});

/** The ground at the middle of `key`, metres from the planet's centre. */
const middleOf = (key: CubeCell): Vec3 => scaled(tileCap(key).centre, R);

const eye = scaled(middleOf(coarse), (R + 1000) / R);

/** Which of the cover's tiles hold `point`, by index. */
function holding(planes: Float32Array, point: Vec3): number[] {
  const about = sub(point, eye);
  const tiles = planes.length / TILE_PLANE_FLOATS;
  return Array.from({ length: tiles }, (_, tile) => tile).filter((tile) =>
    [0, 1, 2, 3].every((side) => {
      const at = tile * TILE_PLANE_FLOATS + side * 4;
      const n = [planes[at], planes[at + 1], planes[at + 2], planes[at + 3]];
      return (
        (n[0] ?? 0) * about[0] +
          (n[1] ?? 0) * about[1] +
          (n[2] ?? 0) * about[2] +
          (n[3] ?? 0) >=
        0
      );
    }),
  );
}

describe('where a frame draws a stand-in', () => {
  const finer = child(1, 1);
  const elsewhere: CubeCell = { face: 'px', level: 10, x: 0, y: 0 };
  const cover = standInCover(
    [
      { key: coarse, standsIn: true },
      { key: finer, standsIn: false },
      { key: elsewhere, standsIn: false },
    ],
    eye,
  );

  it('lists the stand-ins, then the finer tiles inside them alone', () => {
    assert.equal(cover.standIns, 1);
    assert.equal(cover.holes, 1);
    assert.equal(cover.planes.length, 2 * TILE_PLANE_FLOATS);
  });

  it('holds the stand-in’s own ground, and the finer tile’s as a hole', () => {
    assert.deepEqual(holding(cover.planes, middleOf(child(0, 0))), [0]);
    assert.deepEqual(holding(cover.planes, middleOf(finer)), [0, 1]);
    assert.deepEqual(holding(cover.planes, middleOf(elsewhere)), []);
  });
});
