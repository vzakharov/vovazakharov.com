import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  type DoorWall,
  maze,
  mazeDoored,
  planted,
  roomKey,
  settingOf,
  traits,
} from '@/cube/entities/world';

import { mannequinLocation, onStand } from './figures';

const N = 32;
const walls = mazeDoored(maze(planted));
const rolled = traits(planted.seed);

/** So many since a slanted wall moves the stand of but one room in fifty. */
const settings = Array.from({ length: 900 }, (_, index) => {
  const room = { n: N, x: BigInt(index % 30), y: BigInt(index) / 30n };
  return settingOf(walls, rolled, room, null);
});

const PORTAL: DoorWall = { n: N, x: 4n, y: 4n, isEast: true };

/** The same in every room, so that only a slanted wall has a stand anywhere else. */
const chance = () => 0;

it('a mannequin set alight starts where it is drawn standing, facing the same way', () => {
  const spots = new Set<string>();
  for (const setting of settings) {
    for (const portal of [null, PORTAL]) {
      const portalNear = () => portal;
      const stood = onStand({ setting, chance, age: 0, portalNear });
      assert.ok(stood !== null);
      const { room, u, v, yaw } = mannequinLocation(setting, chance, portal);
      assert.equal(room, roomKey(stood.room));
      assert.deepEqual([u, v], [stood.feet[0], stood.feet[2]]);
      assert.equal(yaw, stood.yaw);
      spots.add(`${u} ${v}`);
    }
  }
  assert.ok(spots.size > 1, 'no stand among them is moved off a slanted wall');
});
