import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  maze,
  planted,
  restroomIn,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import { homeOf } from './home';
import { CREATURES } from './made';

const rolled = maze(planted);
const free = () => false;

/** Somebody pinned in a room that is no restroom. */
const astray = (nth: number) => ({
  name: `somebody-${String(nth)}`,
  restroom: '12/0/0',
});
const homes = Array.from({ length: 24 }, (_, nth) =>
  homeOf(rolled, astray(nth), free),
);

describe('the home of a creature', () => {
  it('is the very restroom it was pinned in, or the one it is said to have', () => {
    for (const creature of CREATURES) {
      const { hangsAt, restroom } = creature;
      assert.equal(
        roomKey(homeOf(rolled, creature, free)),
        hangsAt ?? restroom,
        creature.name,
      );
    }
  });

  it('is another where that one is taken', () => {
    for (const creature of CREATURES) {
      const taken = creature.hangsAt ?? creature.restroom;
      const next = homeOf(rolled, creature, (key) => key === taken);
      assert.notEqual(roomKey(next), taken);
      assert.ok(restroomIn(rolled, next) !== null);
    }
  });
});

describe('the home of a creature whose own is no restroom', () => {
  it('is one that is, the same whenever it is asked for', () => {
    const { restroom } = astray(0);
    assert.equal(restroomIn(rolled, roomAt(restroom)), null);
    for (const home of homes) assert.ok(restroomIn(rolled, home) !== null);
    assert.deepEqual(homeOf(rolled, astray(0), free), homes[0]);
  });

  it('is anywhere in the maze: on any floor, and in any part of one', () => {
    const shares = (of: (room: Room) => bigint) =>
      homes.map((home) => Number(of(home)) / Number(roomsAcross(home.n)));
    for (const along of [shares(({ x }) => x), shares(({ y }) => y)]) {
      for (const quarter of [0, 1, 2, 3])
        assert.ok(along.some((share) => Math.floor(share * 4) === quarter));
    }
    const floors = homes.map(({ n }) => n);
    assert.ok(Math.min(...floors) < 25);
    assert.ok(Math.max(...floors) > 50);
  });

  it('is another where that one is taken', () => {
    const [first] = homes;
    assert.ok(first);
    const taken = roomKey(first);
    const next = homeOf(rolled, astray(0), (key) => key === taken);
    assert.notDeepEqual(next, first);
  });
});
