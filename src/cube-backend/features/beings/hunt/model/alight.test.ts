import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FLAILING } from '../../course';
import { fidgeted, NOW, staged, standsIn, ticked } from './beings.test-kit';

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
    for (const n of [2, 6, 20, 30]) {
      const across = 1n << BigInt(n - 1);
      const room = { n, x: 7919n ** 8n % across, y: 6271n ** 8n % across };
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
});
