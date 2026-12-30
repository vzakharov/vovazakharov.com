import assert from 'node:assert/strict';
import { it } from 'node:test';

import { CORNER_AT, type Pose, roomKey, standsOn } from '@/cube/entities/world';

import { sighted } from '../../sight';
import { floorPlan, floorPlanAmong } from './floor-plan';

/** Two rooms of floor 42 with a corner open to both, south-west and north-east of it. */
const PAIR = ['42/170/32', '42/171/31'] as const;

/** `side` of a square, or its opposite, brought a fifth of the way in to the middle. */
const inward = (side: number): number => 0.5 + (side - 0.5) * 0.8;

/** In that corner, which is of the square south-east of it, looking at the slanted wall across. */
function inCorner(): Pose {
  const square = { n: 42, x: 171n, y: 32n };
  const [cut] = floorPlan.slants.cutsOf(square);
  assert.ok(cut !== undefined && cut.beyond !== null);
  const at = CORNER_AT[cut.corner];
  return {
    ...square,
    u: inward(at.u),
    v: inward(at.v),
    yaw: Math.atan2(0.5 - at.v, 0.5 - at.u),
    elevation: 0,
    eyeAbove: 0.32,
    scale: 1,
  };
}

it('whoever is in a corner open to two rooms is in, and sees, the one bought first', () => {
  const pose = inCorner();
  for (const order of [PAIR, PAIR.toReversed()]) {
    const plan = floorPlanAmong({
      sold: new Map(
        order.map((key, at) => [key, { owner: 'me', seq: at + 1 }]),
      ),
    });
    const { rooms } = sighted(plan, pose, { across: 0, reach: 24 }, null);
    const keys = [standsOn(plan.slants, pose), ...rooms].map((room) =>
      roomKey(room),
    );
    assert.deepEqual(keys, [order[0], order[0]]);
  }
});
