import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Room, sight } from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { FAR, poseIn } from '../../lens';
import { tellSeen, viewFrom } from './room-seen';

const seats: readonly Room[] = [
  { n: 1, x: 0n, y: 0n },
  { n: 7, x: 30n, y: 31n },
  { n: 20, x: 300_000n, y: 200_000n },
];

describe('viewFrom', () => {
  it('says the same whether worked out here or told by another thread', () => {
    for (const seat of seats) {
      const seen = sight(poseIn(seat), FAR, plantedWalls);
      assert.deepEqual(viewFrom(seat), seen);
      const told = structuredClone(seen);
      tellSeen(seat, told);
      assert.equal(viewFrom(seat), told);
    }
  });
});
