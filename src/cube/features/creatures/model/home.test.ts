import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  maze,
  planted,
  restroomsFrom,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import { homeOf } from './home';

const rolled = maze(planted);
const free = () => false;
const homes = Array.from({ length: 24 }, (_, nth) =>
  homeOf(rolled, { name: `somebody-${String(nth)}` }, free),
);

describe('the home of a creature', () => {
  it('is a restroom, the same whenever it is asked for', () => {
    for (const home of homes)
      assert.deepEqual(restroomsFrom(rolled, home, 1)[0]?.room, home);
    assert.deepEqual(homeOf(rolled, { name: 'somebody-0' }, free), homes[0]);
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

  it('is on its own floor where it has one', () => {
    const somebody = { name: 'somebody-0', homeFloor: 58 };
    assert.equal(homeOf(rolled, somebody, free).n, 58);
  });

  it('is another where that one is taken', () => {
    const [first] = homes;
    assert.ok(first);
    const taken = roomKey(first);
    const next = homeOf(
      rolled,
      { name: 'somebody-0' },
      (restroom) => restroom === taken,
    );
    assert.notDeepEqual(next, first);
  });
});
