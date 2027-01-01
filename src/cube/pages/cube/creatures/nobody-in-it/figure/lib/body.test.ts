import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Room, Vec3 } from '@/cube/entities/world';
import { CREATURES } from '@/cube/features/creatures';

import { bodyOf } from './body';
import { BROWN_PEN } from './parts';
import { FACE_AS_DRAWN, PER_UNIT } from './stance';

const room: Room = { n: 25, x: 3n, y: 5n };

/** How high over its sole a leg of it ends. */
const SOLE = BROWN_PEN.wide * PER_UNIT;

/** How wide one leg of it is, seen from before it, its `sole` so far from its hip. */
function wideOf(which: 0 | 1, sole: Vec3): number {
  const leg = {
    which,
    hip: [0.5, 0.05, 0.5] as const,
    sole,
    forwards: [1, 0, 0] as const,
    scale: 1,
  };
  const { lines } =
    CREATURES.find(({ name }) => name === 'nobody-in-it') ??
    assert.fail('no such creature');
  const quads = bodyOf(room, lines, FACE_AS_DRAWN, () => null, [leg]);
  const across = quads.flatMap(({ corners }) => corners.map((at) => at[2]));
  return Math.max(...across) - Math.min(...across);
}

describe('a leg of the disguise', () => {
  it('is as thick straight out before it as it is standing', () => {
    for (const which of [0, 1] as const) {
      const standing = wideOf(which, [0.5, 0, 0.5]);
      const lying = wideOf(which, [0.55, 0.0501 - SOLE, 0.5]);
      assert.ok(standing > 0);
      assert.ok(
        Math.abs(lying / standing - 1) < 0.1,
        `${String(lying)} for ${String(standing)}`,
      );
    }
  });
});
