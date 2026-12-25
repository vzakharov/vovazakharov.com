import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { themeOf } from '@/cube/entities/theme';
import {
  endsOf,
  type Find,
  FIRST_PEN,
  holesOf,
  lotSign,
  lyingAt,
  type LyingPen,
  maze,
  mazeDoored,
  penQuads,
  planted,
  type Room,
  roomKey,
  stepped,
  STEPS,
  UNALTERED,
  under,
} from '@/cube/entities/world';

import { type Bounds, boundsOf, INSIDE, overlap, within } from '../../place';
import { furnish, stoodIn } from './furnish';
import { boxOf, plantedSetting } from './planted.test-kit';
import {
  acrossFloor,
  firstPen,
  lyingIn,
  penLyingIn,
  welcomeIn,
} from './welcome';

const { box, pen } = await welcomeIn(planted);

const FIRST: Room = { n: 1, x: 0n, y: 0n };

/** What stands under the middle of `lying`: the thing whose top it is on. */
async function thingUnder({ room, at: [x, y, z] }: Find | LyingPen) {
  const things = stoodIn(await plantedSetting(room), themeOf(room.n).decor);
  return things.find(({ quads }) =>
    quads.some((quad) => {
      const { least, most } = boundsOf([quad]);
      return (
        Math.abs(most[1] - y) < 0.001 &&
        least[0] < x &&
        x < most[0] &&
        least[2] < z &&
        z < most[2]
      );
    }),
  );
}

/** Asserts that `lying`, taking up `space`, lies on a thing under a standing eye, in nothing. */
async function liesWell(lying: Find | LyingPen, space: Bounds): Promise<void> {
  assert.ok(within(space, INSIDE));
  const y = lying.at[1];
  assert.ok(y > 0.05 && y < 0.3);
  assert.notEqual(await thingUnder(lying), undefined);
  const { room } = lying;
  for (const quad of furnish(
    await plantedSetting(room),
    themeOf(room.n).decor,
  )) {
    assert.ok(!overlap(boundsOf([quad]), space, -1e-6));
  }
}

describe('welcomeIn', () => {
  it('is one match in a box and a ballpoint pen, the same whoever works it out', async () => {
    const { as, matches, isWelcome } = box;
    assert.deepEqual([as, matches, isWelcome], ['matchbox', 1, true]);
    assert.partialDeepStrictEqual(pen, { ...FIRST_PEN, isWelcome: true });
    assert.deepEqual(await welcomeIn(planted), { box, pen });
  });

  it('has the matchbox in the very room one falls into from floor 1', async () => {
    const quarter = (await holesOf(planted, [FIRST]))(FIRST);
    assert.ok(quarter !== null);
    assert.equal(roomKey(box.room), roomKey(under(FIRST, quarter)));
  });

  it('has both on things under a standing eye, in nothing', async () => {
    await liesWell(box, boxOf(box));
    await liesWell(pen, boundsOf(penQuads(lyingAt(pen), 1, pen.room, pen)));
  });

  it('has the pen on a desk of its own, a step from the matchbox’s room', async () => {
    assert.equal((await thingUnder(box))?.thing, 'desk');
    assert.equal((await thingUnder(pen))?.thing, 'desk');
    const beside = STEPS.map((step) => roomKey(stepped(box.room, step)));
    assert.ok(beside.includes(roomKey(pen.room)));
  });

  it('has neither in a room for sale', async () => {
    const rooms = [box.room, pen.room];
    const isEnd = endsOf(await holesOf(planted, [FIRST, ...rooms]));
    const walls = mazeDoored(maze(planted.seed));
    const lots = { ...pick(UNALTERED, 'sold'), viewer: null };
    for (const room of rooms) {
      assert.equal(lotSign(walls, lots, room, isEnd), null);
    }
  });
});

describe('firstPen', () => {
  it('is across the desk from the matchbox where there is no other', async () => {
    const alone = firstPen([await plantedSetting(box.room)], box);
    assert.ok(alone !== null);
    assert.deepEqual(await thingUnder(alone), await thingUnder(box));
    // Most of a desk's length, of 1.4 m.
    assert.ok(acrossFloor(alone.at, box.at) > 0.15);
    await liesWell(
      alone,
      boundsOf(penQuads(lyingAt(alone), 1, alone.room, alone)),
    );
  });

  it('is nowhere without a desk', () => {
    assert.equal(firstPen([], box), null);
  });
});

describe('lyingIn', () => {
  it('is the welcome in its room, and in no other', async () => {
    const setting = await plantedSetting(box.room);
    assert.equal(lyingIn(setting, { box }), box);
    const elsewhere: Find = { ...box, room: { n: 2, x: 1n, y: 0n } };
    assert.equal(lyingIn(setting, { box: elsewhere }), null);
  });
});

describe('penLyingIn', () => {
  it('is the welcome in its room, and not by the matchbox', async () => {
    const lying = async (room: Room) => {
      const setting = await plantedSetting(room);
      return penLyingIn(setting, lyingIn(setting, { box }), { pen });
    };
    assert.equal(await lying(pen.room), pen);
    assert.equal(await lying(box.room), null);
  });
});
