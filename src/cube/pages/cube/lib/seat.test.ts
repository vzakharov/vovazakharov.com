import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Facet, Pose, Vec3 } from '@/cube/entities/world';
import type { Cabinet } from '@/cube/features/decor';

import { centreOf, glidedTo, looksRather, seatAt, takenFrom } from './seat';

const room = { n: 10, x: 3n, y: 4n };

/** A face none of this asks about. */
const side: Facet = {
  room,
  normal: [0, 0, 1],
  corners: [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ],
};

/** A cabinet against the room's west wall, its glass facing east. */
const standing: Cabinet = {
  room,
  ordinal: 0,
  glass: {
    room,
    normal: [1, 0, 0],
    corners: [
      [0.1, 0.25, 0.56],
      [0.1, 0.25, 0.46],
      [0.1, 0.33, 0.46],
      [0.1, 0.33, 0.56],
    ],
  },
  marquee: side,
  panel: {
    room,
    normal: [0, 1, 0],
    corners: [
      [0.18, 0.2, 0.56],
      [0.18, 0.2, 0.46],
      [0.12, 0.22, 0.46],
      [0.12, 0.22, 0.56],
    ],
  },
  bands: [side, side],
};

/** A body a little over a metre before it, looking at it. */
const body: Pose = {
  ...room,
  u: 0.35,
  v: 0.5,
  yaw: Math.PI,
  elevation: 0,
  eyeAbove: 0.32,
  scale: 1,
};
const machines = [{ built: standing }];

describe('sitting down to a machine', () => {
  it('is offered to a body near its front that looks at it', () => {
    assert.equal(takenFrom(body, machines), machines[0]);
  });

  it('is not offered from afar, from behind, from another room or looking away', () => {
    for (const elsewhere of [
      { ...body, u: 0.9 },
      { ...body, u: 0.02, yaw: 0 },
      { ...body, x: 4n },
      { ...body, yaw: 0 },
    ]) {
      assert.equal(takenFrom(elsewhere, machines), null);
    }
  });

  it('takes the nearer of two', () => {
    const farther: Cabinet = {
      ...standing,
      glass: {
        ...standing.glass,
        corners: [
          [0.05, 0.25, 0.66],
          [0.05, 0.25, 0.56],
          [0.05, 0.33, 0.56],
          [0.05, 0.33, 0.66],
        ],
      },
    };
    const taken = takenFrom(body, [{ built: farther }, ...machines]);
    assert.equal(taken?.built, standing);
  });

  it('gives way to what the body looks at more nearly', () => {
    const sign = { u: 0.1, v: 0.75 };
    assert.ok(looksRather(body, standing, sign));
    assert.ok(!looksRather({ ...body, yaw: Math.PI - 0.7 }, standing, sign));
  });
});

const offOf = ({ u, v, eyeAbove }: Pose, [x, y, z]: Vec3): number =>
  Math.hypot(u - x, eyeAbove - y, v - z);

describe('the eye of who plays', () => {
  it('is square before the glass, and farther off on a narrow screen', () => {
    const seat = seatAt(standing, body, 1.6);
    const middle = centreOf(standing.glass);
    assert.ok(Math.abs(seat.v - middle[2]) < 1e-9);
    assert.ok(Math.abs(Math.abs(seat.yaw) - Math.PI) < 1e-9);
    const tall = seatAt(standing, body, 0.46);
    assert.ok(offOf(tall, middle) > offOf(seat, middle));
  });

  it('glides there from where the body stands, the short way round', () => {
    const seat = { ...seatAt(standing, body, 1.6), yaw: -Math.PI + 0.1 };
    assert.deepEqual(glidedTo(body, seat, 0), body);
    const there = glidedTo(body, seat, 1);
    assert.ok(Math.abs(there.u - seat.u) < 1e-9);
    assert.ok(Math.abs(there.yaw - (Math.PI + 0.1)) < 1e-9);
  });
});
