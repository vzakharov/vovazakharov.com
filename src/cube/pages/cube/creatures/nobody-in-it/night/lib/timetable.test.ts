import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomKey } from '@/cube/entities/world';

import { goesWithoutGap, nightsOut } from '../../../scene/index.test-only';
import { headsIn } from '../../heads';
import { nobodysNight } from './stretches';
import { timetableOf } from './timetable';

const nights = await nightsOut('nobody-in-it', 10);

await describe('a night of the disguise', async () => {
  await it('goes from its paper back to it without a gap, a room at a time', () => {
    for (const night of nights) goesWithoutGap(night, nobodysNight);
  });

  await it('is of several things, out of its restroom too, and like no other', () => {
    const told = nights.map(({ creature, stays }) =>
      timetableOf(stays, creature),
    );
    for (const plans of told) {
      const did = plans.flatMap(({ deeds }) => deeds.map(({ does }) => does));
      assert.ok(new Set(did).size >= 3, String(did));
      assert.equal(did[0], 'mirror');
      const at = plans.filter(({ deeds }) => deeds.length > 0);
      const rooms = new Set(at.map(({ during }) => roomKey(during.room)));
      assert.ok(rooms.size >= 2);
    }
    const alike = new Set(
      told.map((plans) => JSON.stringify(plans.map(({ deeds }) => deeds))),
    );
    assert.equal(alike.size, nights.length);
  });

  await it('is something in every night, and another thing each time while there is another', () => {
    for (const { creature, night, stays, inside } of nights) {
      const { planned, roundOf } = nobodysNight(creature, night, stays);
      let worn = 0;
      for (const { during: stay } of planned) {
        const setting = inside(stay.room);
        const { course } = roundOf(stay, setting);
        const heads = course.flatMap((stretch) =>
          stretch.does === 'wear' ? [stretch.head] : [],
        );
        const most = headsIn(setting, creature).length;
        assert.equal(new Set(heads).size, Math.min(heads.length, most));
        worn += heads.length;
      }
      assert.ok(worn > 0);
    }
  });
});
