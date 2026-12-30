import assert from 'node:assert/strict';
import { it } from 'node:test';

import { CORNERS, type DoorWall, roomKey } from '@/cube/entities/world';
import { slantedWalls } from '@/cube/entities/world/index.test-only';

import { mannequinLocation, onStand } from './figures';
import { settingOf, SHUT } from './setting.test-kit';

/** A room for each corner a slanted wall can run across. */
const settings = CORNERS.map((corner) => ({
  ...settingOf(corner),
  ...slantedWalls(SHUT, corner),
}));

const PORTAL: DoorWall = { n: 7, x: 4n, y: 4n, isEast: true };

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
