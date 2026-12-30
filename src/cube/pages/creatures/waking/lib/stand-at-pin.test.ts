import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  decodeAddress,
  encodeAddress,
  maze,
  planted,
  restroomsFrom,
  roomKey,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { isInStall, pinSpotIn } from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

import { standAtPin } from './stand-at-pin';

it('an address puts one before the drawing of any restroom, looking at it', async () => {
  const rooms = [7, 20, 33, 58].flatMap((n) =>
    restroomsFrom(maze(planted), { n, x: 0n, y: 0n }, 12),
  );
  await Promise.all(
    rooms.map(async ({ room }) => {
      const setting = settingOf(plantedWalls, traits(planted.seed), room, null);
      const pin = pinSpotIn(setting);
      const fragment = await encodeAddress(planted, {
        hatch: null,
        fell: 1,
        at: standAtPin(setting),
      });
      const at = (await decodeAddress(planted, fragment))?.at;
      assert.ok(pin && at);
      assert.equal(roomKey(at), roomKey(room));
      assert.ok(isInStall(pin, at));
      const off = Math.atan2(pin.at.v - at.v, pin.at.u - at.u) - at.yaw;
      assert.ok(Math.cos(off) > 0.999);
    }),
  );
});
