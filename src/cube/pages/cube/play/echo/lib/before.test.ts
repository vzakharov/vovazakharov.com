import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type InRoom, type Slants, STRAIGHT } from '@/cube/entities/world';

import { before } from './before';

const AT = { room: '8/1/1', eyeAbove: 0.32, scale: 1 };

type Looking = InRoom & { yaw: number };

/** `spot` as seen from `at`: how far off it is, and how far aside of where `at` looks, in radians. */
function seen(at: Looking, slants = STRAIGHT) {
  const spot = before({ ...AT, ...at }, slants);
  assert.ok(spot);
  const [du, dv] = [spot.u - at.u, spot.v - at.v];
  const way = Math.atan2(dv, du);
  // They stand face to face.
  assert.ok(Math.cos(spot.yaw - way) < -0.999);
  assert.ok(Math.min(spot.u, spot.v) > 0 && Math.max(spot.u, spot.v) < 1);
  return { off: Math.hypot(du, dv), aside: Math.cos(way - at.yaw), spot };
}

describe('before', () => {
  it('is straight ahead where there is room', () => {
    const { off, aside } = seen({ u: 0.3, v: 0.5, yaw: 0 });
    assert.ok(Math.abs(off - 0.3) < 1e-9);
    assert.ok(aside > 0.999);
  });

  it('is nearer where a wall is, and aside of one too near', () => {
    const near = seen({ u: 0.7, v: 0.5, yaw: 0 });
    assert.ok(near.off < 0.3);
    assert.ok(near.aside > 0.999);
    const facing = seen({ u: 0.93, v: 0.93, yaw: Math.PI / 4 });
    assert.ok(facing.off > 0.15);
  });

  it('is on the player’s side of a slanted wall', () => {
    const slants: Slants = {
      ...STRAIGHT,
      cutsOf: () => [{ corner: 0, beyond: null }],
    };
    const { spot } = seen({ u: 0.6, v: 0.6, yaw: Math.PI / 4 }, slants);
    assert.ok(spot.u + spot.v < 1.5);
  });
});
