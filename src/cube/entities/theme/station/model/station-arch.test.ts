import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { ARCH_BOARD, PIER_WIDE } from '@/cube/shared/structure';

import { stationArch } from './station-arch';
import { stationDyes, stationLook } from './station-look';

const SEEDS = Array.from({ length: 500 }, (_, seed) => seed);
const arches = SEEDS.map((seed) => stationArch(seed));

describe('a station’s arch', () => {
  it('is the same for one word every time, in the dyes of that station', () => {
    for (const seed of SEEDS) {
      const arch = stationArch(seed);
      assert.deepEqual(arch, arches[seed]);
      const dyes: readonly number[] = stationDyes(stationLook(seed));
      for (const paint of [...arch.blocks, arch.keystone])
        assert.ok(dyes.includes(paint));
    }
  });

  it('comes in every shape, and in each coloured more ways than one', () => {
    const shapes = Map.groupBy(SEEDS, (seed) => arches[seed]?.half);
    assert.equal(shapes.size, 5);
    for (const seeds of shapes.values()) {
      const turns = new Set(
        seeds.map((seed) => {
          const { blocks, keystone } = stationArch(seed);
          const dyes: readonly number[] = stationDyes(stationLook(seed));
          return [...blocks, keystone]
            .map((one) => dyes.indexOf(one))
            .join('/');
        }),
      );
      assert.equal(turns.size, 4);
    }
  });

  it('rises from its pier to a crown its board is over, and never falls', () => {
    for (const { spring, apex, half } of arches) {
      assert.ok(spring < apex && apex < CEILING_HEIGHT);
      assert.ok(apex > ARCH_BOARD.hungAt - ARCH_BOARD.height / 2);
      assert.deepEqual(half[0], [0, 0]);
      for (const end of half.at(-1) ?? []) assert.ok(Math.abs(end - 1) < 1e-9);
      for (const [nth, [along, up]] of half.entries()) {
        const [before, under] = half[nth - 1] ?? [0, 0];
        assert.ok(along >= before - 1e-9 && up >= under - 1e-9);
      }
    }
  });

  it('is over the eyes of a body as near a pier as one gets', () => {
    const nearest = BODY_RADIUS / (0.5 - PIER_WIDE);
    for (const { spring, apex, half } of arches) {
      const over = half.filter(([along]) => along >= nearest);
      for (const [, up] of over)
        assert.ok(spring + up * (apex - spring) > EYE_HEIGHT);
    }
  });
});
