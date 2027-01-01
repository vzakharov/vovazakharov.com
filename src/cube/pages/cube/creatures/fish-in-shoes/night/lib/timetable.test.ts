import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';

import { nightsOut, seconds } from '../../../scene/index.test-only';
import { FLOOD_BRIM, FLOOD_LEAST, floodAt, FLOODS } from './doings';
import { fishsNight } from './stretches';
import { timetableOf } from './timetable';

const nights = await nightsOut('fish-in-shoes', 10);

await describe('a night of the fish in shoes', async () => {
  await it('goes from its paper back to it without a gap, a room at a time', () => {
    for (const { creature, night, nightLasts, stays, inside } of nights) {
      const { planned, roundOf } = fishsNight(creature, night, stays);
      let now = creature.climbTakes;
      for (const { during: stay } of planned) {
        for (const { from, to } of roundOf(stay, inside(stay.room)).course) {
          assert.ok(Math.abs(from - now) < 1e-6);
          assert.ok(to >= from);
          now = to;
        }
        if (stay.leaves !== null) assert.ok(Math.abs(stay.to - now) < 1e-6);
      }
      assert.ok(Math.abs(now - (nightLasts - creature.climbTakes)) < 1e-6);
    }
  });

  await it('floods some room every night, and never the one its sheet hangs in', () => {
    for (const { creature, night, stays } of nights) {
      const flooded = timetableOf(night, stays, creature).filter(({ deeds }) =>
        deeds.some(({ does }) => does === 'flood'),
      );
      assert.ok(flooded.length > 0, `none on night ${String(night)}`);
      for (const { during, deeds } of flooded) {
        assert.ok(during.enters !== null && during.leaves !== null);
        for (const { from, to } of deeds) {
          assert.ok(to - from >= FLOOD_LEAST);
          assert.ok(from > during.from && to < during.to);
        }
      }
    }
  });

  await it('is of several things, and like no other', () => {
    const told = nights.map(({ creature, night, stays }) =>
      timetableOf(night, stays, creature).flatMap(({ deeds }) => deeds),
    );
    for (const deeds of told) {
      assert.ok(new Set(deeds.map(({ does }) => does)).size >= 3);
    }
    const alike = new Set(told.map((deeds) => JSON.stringify(deeds)));
    assert.equal(alike.size, nights.length);
  });
});

await describe('the water of a flood', async () => {
  const lasts = 200;

  await it('comes out of its shoes and all of it goes back', () => {
    const dry = { out: 0, spread: 0, level: 0 };
    assert.deepEqual(floodAt(0, lasts), dry);
    assert.deepEqual(floodAt(FLOODS.runs, lasts), dry);
    assert.deepEqual(floodAt(lasts - FLOODS.dry, lasts), dry);
    assert.deepEqual(floodAt(lasts, lasts), dry);
    const { out, level } = floodAt(lasts / 2, lasts);
    assert.ok(Math.abs(out - 1) < 1e-9 && Math.abs(level - FLOOD_BRIM) < 1e-9);
  });

  await it('leaves air under the ceiling, and comes and goes without a leap', () => {
    assert.ok(FLOOD_BRIM < CEILING_HEIGHT);
    for (const into of seconds(0, lasts, 0.1)) {
      const [now, next] = [floodAt(into, lasts), floodAt(into + 0.1, lasts)];
      assert.ok(now.level >= 0 && now.level <= FLOOD_BRIM);
      assert.ok(Math.abs(next.level - now.level) < 0.003, String(into));
    }
  });

  await it('is a pool about its shoes before it is over the floor, and after', () => {
    for (const into of seconds(0, lasts, 0.1)) {
      const { spread, level } = floodAt(into, lasts);
      if (level > 0) assert.equal(spread, 1, String(into));
    }
  });
});
