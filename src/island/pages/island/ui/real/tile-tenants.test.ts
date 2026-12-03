import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { FilledTile } from '../../lib/tile-protocol';
import type { TileSurfaces } from '../tile-store';
import { lodgedTiles, type TileTenant } from './tile-tenants';

const tileAt = (x: number): FilledTile => ({
  key: { face: 'pz', level: 5, x, y: 7 },
  levels: {
    edges: { right: 5, left: 5, up: 5, down: 5 },
    corners: { sw: 5, se: 5, nw: 5, ne: 5 },
  },
  filled: { low: 0, high: 0, finest: 5 },
  land: null,
  sea: null,
  cover: null,
  sand: null,
  rocky: null,
  floor: null,
  fillMs: 0,
});

/** Surfaces that are the tile's `x`, a cut being its negative, and what was shown and freed of them. */
function plainSurfaces() {
  const shown: number[][] = [];
  const freed: number[] = [];
  const surfaces: TileSurfaces<number, number> = {
    make: ({ key }) => key.x,
    cut: (whole) => -whole,
    free: (whole) => {
      freed.push(whole);
    },
    freeCut: (part) => {
      freed.push(part);
    },
    show: (pieces) => {
      shown.push(pieces.map(({ whole, cut }) => cut ?? whole));
    },
  };
  return { surfaces, shown, freed };
}

/** A tenant holding a label a tile, and what it was shown and made to free. */
function labelTenant() {
  const frames: string[][] = [];
  const freed: string[] = [];
  const tenant: TileTenant<string> = {
    make: ({ key }) => `tile ${String(key.x)}`,
    free: (held) => {
      freed.push(held);
    },
    show: (pieces) => {
      frames.push(
        pieces.map(
          ({ held, offset, standsIn }) =>
            `${held} at ${offset.join(',')}${standsIn ? ' standing in' : ''}`,
        ),
      );
    },
  };
  return { tenant, frames, freed };
}

describe('lodgedTiles', () => {
  it('shows a tenant its holding for each tile a frame draws, and no other', () => {
    const { surfaces, shown } = plainSurfaces();
    const { tenant, frames } = labelTenant();
    const lodged = lodgedTiles(surfaces);
    lodged.lodge(tenant);
    const one = lodged.surfaces.make(tileAt(1));
    const two = lodged.surfaces.make(tileAt(2));
    const cut = lodged.surfaces.cut(two, tileAt(2).key, []);
    lodged.surfaces.show([
      { whole: one, cut: null, offset: [1, 0, 0] },
      { whole: two, cut, offset: [0, 2, 0] },
    ]);
    lodged.surfaces.show([{ whole: one, cut: null, offset: [3, 0, 0] }]);
    assert.deepEqual(shown, [[1, -2], [1]]);
    assert.deepEqual(frames, [
      ['tile 1 at 1,0,0', 'tile 2 at 0,2,0 standing in'],
      ['tile 1 at 3,0,0'],
    ]);
  });

  it("frees a tenant's holding with the tile's own surface", () => {
    const { surfaces, freed } = plainSurfaces();
    const { tenant, freed: letGo } = labelTenant();
    const lodged = lodgedTiles(surfaces);
    lodged.lodge(tenant);
    lodged.surfaces.free(lodged.surfaces.make(tileAt(4)));
    assert.deepEqual(freed, [4]);
    assert.deepEqual(letGo, ['tile 4']);
  });

  it('shows a tenant an empty frame when nothing it holds is drawn', () => {
    const { surfaces } = plainSurfaces();
    const { tenant, frames } = labelTenant();
    const lodged = lodgedTiles(surfaces);
    const before = lodged.surfaces.make(tileAt(1));
    lodged.lodge(tenant);
    lodged.surfaces.show([{ whole: before, cut: null, offset: [0, 0, 0] }]);
    assert.deepEqual(frames, [[]]);
  });
});
