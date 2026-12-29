import assert from 'node:assert/strict';
import test from 'node:test';

import {
  type DoorWall,
  maze,
  mazeDoored,
  restroomsFrom,
} from '@/cube/entities/world';

import { restroomsOn } from './restrooms';
import type { StandsAt } from './shown';
import { map } from './shown.test-kit';

const rolled = maze({ seed: '8675309', maze: 0 });
const { isRestroom } = mazeDoored(rolled);
const RESTROOMS = restroomsFrom(rolled, { n: 9, x: 0n, y: 0n }, 4);
const DOORS = new Map(
  RESTROOMS.map(({ door }, nth) => [String(nth), door] as const),
);
const doors: StandsAt = () => 'door';
const NOT_LAID = new Map<DoorWall, 'door'>();

/** The restrooms of a map that has seen every one of `DOORS`, and `opened` those. */
const foundWith = (opened: Iterable<string>, standsAt = doors) =>
  restroomsOn(
    { ...map({}), sides: DOORS, opened: new Set(opened) },
    standsAt,
    isRestroom,
  );

await test('a map has the restroom behind each door the player has opened', () => {
  const rooms = RESTROOMS.map(({ room }) => room);
  assert.equal(rooms.length, 4);
  assert.deepEqual(foundWith(DOORS.keys()), rooms);
  assert.deepEqual(foundWith(['2']), rooms.slice(2, 3));
});

await test('it has none whose door was only seen', () => {
  assert.deepEqual(foundWith([]), []);
});

await test('it has none where the walls are not laid yet, nor behind a portal', () => {
  assert.deepEqual(
    foundWith(DOORS.keys(), (wall) => NOT_LAID.get(wall)),
    [],
  );
  assert.deepEqual(
    foundWith(DOORS.keys(), () => 'portal'),
    [],
  );
});
