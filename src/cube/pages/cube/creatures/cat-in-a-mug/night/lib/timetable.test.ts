import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { goesWithoutGap, nightsOut } from '../../../scene/index.test-only';
import { fullIn } from './doings';
import { catsNight } from './stretches';
import { timetableOf } from './timetable';

const nights = await nightsOut('cat-in-a-mug', 10);

await describe('a night of the cat in the mug', async () => {
  await it('goes from its paper back to it without a gap, a room at a time', () => {
    for (const night of nights) goesWithoutGap(night, catsNight);
  });

  await it('draws water in restrooms alone, and goes home empty', () => {
    for (const { creature, night, stays } of nights) {
      let brimful = 0;
      for (const plan of timetableOf(creature, night, stays)) {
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
      timetableOf(creature, night, stays),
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
