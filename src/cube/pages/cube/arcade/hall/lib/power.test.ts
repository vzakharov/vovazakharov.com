import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Vec3 } from '@/cube/entities/world';

import { powerOver } from './power';

/** A machine `metres` east of the middle of the room the eye is in. */
const standing = (id: string, metres: number) => ({
  id,
  centredAt: [metres / 5, 0, 0] as const satisfies Vec3,
});

const LOOKING = { eye: [0, 0, 0] as const satisfies Vec3 };
const ROW = [standing('far', 14), standing('near', 3), standing('mid', 7)];

/** The power over machines as `ROW` has them, before the first frame. */
const powered = () => powerOver<(typeof ROW)[number]>();

const idsOf = (all: ReadonlyArray<{ id: string }>) => all.map(({ id }) => id);

/** Every machine of `ROW` as it comes on, frame by frame, the first of `ready` from `from` on. */
function cameOn(ready: typeof ROW, from = 0): string[] {
  const power = powered();
  const order: string[] = [];
  for (let now = 0; now < 4000; now += 16) {
    order.push(
      ...idsOf(power.frame(ROW, now < from ? [] : ready, LOOKING, now)),
    );
  }
  return order;
}

describe('powerOver', () => {
  it('has all of them dark until one has something to show', () => {
    assert.deepEqual(cameOn([]), []);
  });

  it('has all of them dark while whoever looks is near none', () => {
    assert.deepEqual(cameOn([standing('far', 14)]), []);
  });

  it('has the nearest come on first and the rest by how far off they are', () => {
    assert.deepEqual(cameOn(ROW, 500), ['near', 'mid', 'far']);
  });

  it('has each come on once, however the eye goes on', () => {
    const power = powered();
    const order: string[] = [];
    let lit = 0;
    for (let now = 0; now < 4000; now += 16) {
      // Backing off from the nearest at a run.
      const eye: Vec3 = [(-4 * now) / 5000, 0, 0];
      order.push(...idsOf(power.frame(ROW, ROW, { eye }, now)));
      const on = power.onOf(standing('near', 3));
      assert.ok(on >= lit, `${String(on)} after ${String(lit)}`);
      lit = on;
    }
    assert.equal(lit, 1);
    assert.deepEqual(order, ['near', 'mid', 'far']);
  });

  it('has one that comes into sight after all that on already', () => {
    const power = powered();
    for (let now = 0; now < 9000; now += 16) {
      power.frame(ROW, ROW, LOOKING, now);
    }
    const late = standing('late', 4);
    assert.deepEqual(power.frame([...ROW, late], [], LOOKING, 9000), []);
    assert.equal(power.onOf(late), 1);
  });

  it('is as staged, whatever has happened', () => {
    const power = powered();
    power.stage(0);
    power.frame(ROW, ROW, LOOKING, 0);
    power.frame(ROW, ROW, LOOKING, 5000);
    assert.equal(power.within(), 0);
    power.stage(20);
    power.frame(ROW, ROW, LOOKING, 5016);
    assert.equal(power.within(), 20);
  });
});
