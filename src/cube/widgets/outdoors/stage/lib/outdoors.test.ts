import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SUN_DIR } from '@/cube/shared/cube-boundary';
import type { Vec3 } from '@/cube/shared/lib/vec';
import { assemble } from '@/cube/shared/shader';
import { toWorld } from '@/cube/entities/island';

import { cubeShadow } from './cube-shadow';
import { CUBE_SHADOW } from './cube-shadow.shader.generated';
import { CUBE_STATE, CUBE_STATE_FLOATS, packCubeState } from './cube-state';

describe('cubeShadow', () => {
  const middle = toWorld([0.5, 0, 0.5]);
  const down = (metres: number): Vec3 => [
    middle[0] - SUN_DIR[0] * metres,
    middle[1] - SUN_DIR[1] * metres,
    middle[2] - SUN_DIR[2] * metres,
  ];

  it('is dark down-sun of the cube and lit beside it and up-sun', () => {
    assert.equal(cubeShadow(down(10)), 0);
    assert.equal(cubeShadow(down(-10)), 1);
    const [x, y, z] = down(10);
    assert.equal(cubeShadow([x, y, z + 6]), 1);
  });

  /** How far the edge runs across the shadow, `metres` down-sun. */
  const edge = (metres: number): number => {
    const [x, y, z] = down(metres);
    let wide = 0;
    for (let across = 0; across < 6; across += 0.002) {
      const lit = cubeShadow([x, y, z + across]);
      if (lit > 0.01 && lit < 0.99) wide += 0.002;
    }
    return wide;
  };

  it('softens its edge with distance', () => {
    assert.ok(edge(30) > 2 * edge(5), `${String(edge(30))} ${String(edge(5))}`);
  });

  it('is assembled with the cube and the sun it reads', () => {
    const source = assemble([CUBE_SHADOW]);
    assert.ok(
      source.indexOf('const CUBE_MIN') < source.indexOf('fn cubeShadow'),
    );
    assert.ok(
      source.indexOf('const SUN_DIR') < source.indexOf('fn cubeShadow'),
    );
  });
});

describe('packCubeState', () => {
  it('says whether the ladder stands', () => {
    assert.deepEqual([...packCubeState({})], [1, 0, 0, 0]);
    assert.deepEqual([...packCubeState({ ladderGone: true })], [0, 0, 0, 0]);
    assert.equal(packCubeState({}).length, CUBE_STATE_FLOATS);
    assert.ok(CUBE_STATE.listing.includes('@group(0) @binding(1)'));
  });
});
