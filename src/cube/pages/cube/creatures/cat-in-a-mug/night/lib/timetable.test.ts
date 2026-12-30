import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nightsOut } from '../../../scene/index.test-only';
import { fullIn } from './doings';
import { catsNight } from './stretches';
import { timetableOf } from './timetable';

const nights = await nightsOut('cat-in-a-mug', 10);

await describe('a night of the cat in the mug', async () => {
  await it('goes from its paper back to it without a gap, a room at a time', () => {
    for (const { creature, night, nightLasts, stays, inside } of nights) {
      const { planned, roundOf } = catsNight(creature, night, stays);
      let now = creature.climbTakes;
      for (const { during: stay } of planned) {
        for (const { from, to } of roundOf(stay, inside(stay.room)).stretches) {
          assert.ok(Math.abs(from - now) < 1e-6);
          assert.ok(to >= from);
          now = to;
        }
        if (stay.leaves !== null) assert.ok(Math.abs(stay.to - now) < 1e-6);
      }
      assert.ok(Math.abs(now - (nightLasts - creature.climbTakes)) < 1e-6);
    }
  });

  await it('draws water in restrooms alone, and goes home empty', () => {
    for (const { creature, night, stays } of nights) {
      let brimful = 0;
      for (const plan of timetableOf(night, stays, creature)) {
        assert.equal(plan.brimful, brimful);
        for (const { does } of plan.deeds) {
          if (does === 'fill')
            assert.ok(plan.during.isRestroom && brimful === 0);
          if (does === 'pour' || does === 'dry')
            assert.ok(plan.during.isRestroom);
          brimful = fullIn(does, Infinity, brimful);
        }
      }
      assert.equal(brimful, 0);
    }
  });

  await it('is of several things, out of its restroom too, and like no other', () => {
    const told = nights.map(({ creature, night, stays }) =>
      timetableOf(night, stays, creature),
    );
    for (const plans of told) {
      const did = plans.flatMap(({ deeds }) => deeds.map(({ does }) => does));
      assert.ok(new Set(did).size >= 3, String(did));
      assert.ok(did.includes('fill'));
      assert.ok(
        plans.some(
          ({ during: stay, deeds }) => !stay.isRestroom && deeds.length > 0,
        ),
      );
    }
    const alike = new Set(
      told.map((plans) => JSON.stringify(plans.map(({ deeds }) => deeds))),
    );
    assert.equal(alike.size, nights.length);
  });
});
