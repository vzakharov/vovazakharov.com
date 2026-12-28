import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Pose, Walls } from '@/cube/entities/world';

import { heardAt, reachOf, wallsBetween } from './earshot';

const EAR: Pose = {
  n: 13,
  x: 10n,
  y: 10n,
  u: 0.5,
  v: 0.5,
  yaw: 0,
  elevation: 0,
  eyeAbove: 0.3,
  scale: 1,
};

/** Every wall shut but the one between the ear's room and the next one east. */
const ONE_WAY: Walls = {
  isOpenEast: (_, x, y) => x === 10n && y === 10n,
  isOpenSouth: () => false,
};

const between = (u: number, v: number) => wallsBetween(ONE_WAY, EAR, u, v);

const spot = (u: number, v: number) => ({
  room: { n: 13, x: 10n, y: 10n },
  at: [u, 0.3, v] as const,
});

describe('wallsBetween', () => {
  it('counts the shut walls a straight line goes through', () => {
    assert.equal(between(0.9, 0.1), 0);
    assert.equal(between(1.5, 0.5), 0);
    assert.equal(between(2.5, 0.5), 1);
    assert.equal(between(-1.5, 0.5), 2);
    assert.equal(between(0.5, 2.5), 2);
    assert.equal(between(0.5, -0.5), 1);
    // East first, then south out of the room it came to.
    assert.equal(between(2.4, 1.2), 2);
  });
});

describe('heardAt', () => {
  it('puts what is ahead ahead and what is south to the right', () => {
    const { position } = heardAt(EAR, spot(0.9, 0.5));
    assert.ok(Math.abs(position[2] + 0.4) < 1e-9);
    const [right] = heardAt(EAR, spot(0.5, 0.9)).position;
    assert.ok(Math.abs(right - 0.4) < 1e-9);
  });

  it('keeps the way off whichever way the head is turned', () => {
    for (const yaw of [0, 1, 2]) {
      for (const elevation of [-1, 0, 0.7]) {
        const { position, sidesOff } = heardAt(
          { ...EAR, yaw, elevation },
          spot(0.8, 0.1),
        );
        assert.ok(Math.abs(Math.hypot(...position) - sidesOff) < 1e-9);
      }
    }
  });
});

describe('reachOf', () => {
  it('hears the floor below through its slab alone', () => {
    const { walls } = reachOf(ONE_WAY, EAR, {
      room: { n: 14, x: 23n, y: 20n },
      at: [0.5, 0.1, 0.5],
    });
    assert.equal(walls, 1);
  });
});
