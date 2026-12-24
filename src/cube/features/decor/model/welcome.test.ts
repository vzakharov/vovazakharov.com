import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { themeOf } from '@/cube/entities/theme';
import {
  type Find,
  holesOf,
  lyingAt,
  matchboxQuads,
  maze,
  mazeDoored,
  planted,
  type Room,
  roomKey,
  settingOf,
  traits,
  under,
} from '@/cube/entities/world';

import { boundsOf, INSIDE, overlap, within } from './clear';
import { furnish } from './furnish';
import { lyingIn, welcomeIn } from './welcome';

const welcome = await welcomeIn(planted);

const settingAt = async (room: Room) =>
  settingOf(
    mazeDoored(maze(planted.seed)),
    traits(planted.seed),
    room,
    (await holesOf(planted, [room]))(room),
  );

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
    const setting = await settingAt(welcome.room);
    const bounds = boundsOf(
      matchboxQuads(lyingAt(welcome), 1, welcome.room, {
        paper: 0,
        prints: [],
      }),
    );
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
    assert.equal(lyingIn(await settingAt(welcome.room), welcome), welcome);
    const elsewhere: Find = { ...welcome, room: { n: 2, x: 1n, y: 0n } };
    assert.equal(lyingIn(await settingAt(welcome.room), elsewhere), null);
  });
});
