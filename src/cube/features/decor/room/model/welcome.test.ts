import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { themeOf } from '@/cube/entities/theme';
import {
  type Find,
  holesOf,
  planted,
  type Room,
  roomKey,
  under,
} from '@/cube/entities/world';

import { boundsOf, INSIDE, overlap, within } from '../../place';
import { furnish } from './furnish';
import { boxOf, plantedSetting } from './planted.test-kit';
import { lyingIn, welcomeIn } from './welcome';

const welcome = await welcomeIn(planted);

describe('welcomeIn', () => {
  it('is one match in a box, the same whoever works it out', async () => {
    const { as, matches, isWelcome } = welcome;
    assert.deepEqual([as, matches, isWelcome], ['matchbox', 1, true]);
    assert.deepEqual(await welcomeIn(planted), welcome);
  });

  it('lies in the very room one falls into from floor 1', async () => {
    const first: Room = { n: 1, x: 0n, y: 0n };
    const quarter = (await holesOf(planted, [first]))(first);
    assert.ok(quarter !== null);
    assert.equal(roomKey(welcome.room), roomKey(under(first, quarter)));
  });

  it('lies on a thing under a standing eye, in nothing', async () => {
    const setting = await plantedSetting(welcome.room);
    const bounds = boxOf(welcome);
    assert.ok(within(bounds, INSIDE));
    const [x, y, z] = welcome.at;
    assert.ok(y > 0.05 && y < 0.3);
    const quads = furnish(setting, themeOf(welcome.room.n).decor).map((quad) =>
      boundsOf([quad]),
    );
    assert.ok(
      quads.some(
        ({ least, most }) =>
          Math.abs(most[1] - y) < 0.001 &&
          least[0] < x &&
          x < most[0] &&
          least[2] < z &&
          z < most[2],
      ),
    );
    for (const quad of quads) assert.ok(!overlap(quad, bounds, -1e-6));
  });
});

describe('lyingIn', () => {
  it('is the welcome in its room, and in no other', async () => {
    const setting = await plantedSetting(welcome.room);
    assert.equal(lyingIn(setting, welcome), welcome);
    const elsewhere: Find = { ...welcome, room: { n: 2, x: 1n, y: 0n } };
    assert.equal(lyingIn(setting, elsewhere), null);
  });
});
