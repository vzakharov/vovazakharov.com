import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Ajar,
  DOORWAY_CLEAR,
  DOORWAY_DEEP,
  leafLine,
} from '@/cube/entities/world';

import { passage } from './passage';

/** Floor 3's east wall of room (0, 0), its leaf swung east by `angle`. */
const door = (angle: number): Ajar => ({
  n: 3,
  x: 0n,
  y: 0n,
  isEast: true,
  toward: 1,
  angle,
});

const OPEN = door(Math.PI / 2);
const MIDDLE = (DOORWAY_CLEAR.from + DOORWAY_CLEAR.to) / 2;
const { hinge } = leafLine(OPEN);
/** Along the wall towards the hinge, and away from it. */
const toHinge = Math.sign(hinge - MIDDLE);

/** A line crossing the wall's line at `along`, east, `slope` along per unit across. */
const crossing = (along: number, slope: number) => ({
  along,
  slope,
  run: 0.5,
  secant: Math.hypot(1, slope),
});

describe('a line of sight at a door held open', () => {
  it('goes straight through the middle', () => {
    assert.equal(passage(OPEN, crossing(MIDDLE, 0)), 'through');
  });

  it('meets a jamb when it slants across the doorway by its edge', () => {
    const edge = DOORWAY_CLEAR.from + DOORWAY_DEEP / 4;
    assert.equal(passage(OPEN, crossing(edge, -1)), 'short');
  });

  it('is stopped past the wall by the leaf on the hinge side', () => {
    assert.equal(passage(OPEN, crossing(MIDDLE, 2 * toHinge)), 'past');
  });

  it('slants past the leaf on the other side', () => {
    assert.equal(passage(OPEN, crossing(MIDDLE, -2 * toHinge)), 'through');
  });

  it('stops at a leaf swung shut', () => {
    assert.equal(passage(door(0), crossing(MIDDLE, 0)), 'short');
  });
});
