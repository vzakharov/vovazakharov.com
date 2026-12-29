import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FLAILING } from '../../course';
import {
  fidgeted,
  NOW,
  passed,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';

/** A room of floor `n`, the same each time, another for each `at`. */
const someRoom = (n: number, at = 0) => {
  const across = 1n << BigInt(n - 1);
  const place = (prime: bigint) => (prime * BigInt(at + 1)) ** 8n % across;
  return { n, x: place(7919n), y: place(6271n) };
};

/** The most milliseconds a decision may take, some ten times what the slowest takes on an idle machine. */
const BUDGET_MS = 2500;

describe('a mannequin set alight', () => {
  it('throws itself about where it stood before it runs', () => {
    const room = { n: 13, x: 700n, y: 900n };
    const feet = standsIn(room, 0.3, 0.7);
    const stage = staged();
    stage.beings.ignite({ room, beat: 0, feet, by: 'who' }, NOW);
    const spot = () => {
      const pose = [...stage.shown.values()][0]?.pose;
      return [pose?.room, pose?.u, pose?.v];
    };
    const runs = NOW + 1000 * FLAILING;
    ticked(stage, NOW, runs);
    assert.deepEqual(spot(), [feet.room, feet.u, feet.v]);
    ticked(stage, runs, runs + 1000);
    assert.notDeepEqual(spot(), [feet.room, feet.u, feet.v]);
  });

  it('finds water and whoever lit it from any floor, each choice within its budget, and waits for a step of theirs', () => {
    for (const n of [6, 9, 20, 30]) {
      const room = someRoom(n);
      const stage = staged([], () => false);
      const { beings, deaths } = stage;
      beings.ignite({ room, beat: 0, feet: standsIn(room), by: 'who' }, NOW);
      const day = NOW + 86_400_000;
      const { slowest } = ticked(stage, NOW, day);
      assert.ok(slowest < BUDGET_MS, `${slowest} ms`);
      assert.equal(deaths.length, 0);
      fidgeted(stage, standsIn(room), day, day + 10_000);
      assert.equal(deaths.length, 1, `floor ${n}`);
      assert.equal(deaths[0]?.death.pose.room, standsIn(room).room);
    }
  });

  it('goes back into no portal it has just come out of', () => {
    let through = 0;
    for (const [at, n] of [12, 20, 27, 45, 66].entries()) {
      const room = someRoom(n, at + 2);
      const stage = staged([], () => false);
      stage.beings.ignite(
        { room, beat: 0, feet: standsIn(room), by: 'who' },
        NOW,
      );
      const ran = passed(stage, 'lit', 6);
      assert.equal(ran.back, 0, `floor ${n}`);
      through += ran.through;
    }
    assert.ok(through > 20, `${through}`);
  });
});
