import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  maze,
  planted,
  restroomSomewhere,
  roomBefore,
  roomBeyond,
  roomKey,
} from '@/cube/entities/world';

import { CREATURES } from './made';
import { type NightOut, staysOf, strollOf } from './stays';
import { strolledBy } from './stroll';

const rolled = maze(planted);
const found = restroomSomewhere(rolled, 21, { across: 2n ** 62n, down: 9n });
if (found === null) throw new Error('No restroom');
const { room: hangsIn } = found;

/** The shortest night there is, one of a middling length, and the longest. */
const NIGHTS: readonly NightOut[] = [900, 1700, 2640].map(
  (nightLasts, night) => ({
    night,
    hangsIn,
    nightLasts,
  }),
);

const nightsOf = CREATURES.flatMap((creature) =>
  NIGHTS.map((night) => {
    const asked = strollOf(creature, night);
    const visits =
      asked === null ? [] : strolledBy(rolled, asked, new Set<string>());
    return { creature, night, stays: staysOf(creature, night, visits) };
  }),
);

describe('the stays of a creature’s night', () => {
  it('fill the night, each beginning as the one before it ends', () => {
    for (const { night, stays } of nightsOf) {
      let now = 0;
      for (const { from, to } of stays) {
        assert.equal(from, now);
        assert.ok(to > from);
        now = to;
      }
      assert.equal(now, night.nightLasts);
    }
  });

  it('begin and end at home, and lead from room to next room', () => {
    for (const { night, stays } of nightsOf) {
      const [first, last] = [stays[0], stays.at(-1)];
      assert.ok(first !== undefined && last !== undefined);
      assert.equal(first.enters, null);
      assert.equal(last.leaves, null);
      for (const { room } of [first, last])
        assert.equal(roomKey(room), roomKey(night.hangsIn));
      for (const [nth, { room, leaves }] of stays.entries()) {
        const next = stays[nth + 1];
        if (next === undefined) break;
        assert.ok(leaves !== null);
        assert.equal(leaves, next.enters);
        assert.equal(roomKey(roomBefore(leaves)), roomKey(room));
        assert.equal(roomKey(roomBeyond(leaves)), roomKey(next.room));
      }
    }
  });

  it('leave time at home to climb out and back in', () => {
    for (const { creature, stays } of nightsOf) {
      for (const stay of [stays[0], stays.at(-1)]) {
        assert.ok(stay !== undefined);
        assert.ok(stay.to - stay.from >= creature.climbTakes);
      }
    }
  });

  it('are one stay at home for whoever goes nowhere', () => {
    for (const { creature, stays } of nightsOf) {
      if (creature.strolls === null) assert.equal(stays.length, 1);
      else assert.ok(stays.length > 2, `${creature.name} never left`);
    }
  });
});
