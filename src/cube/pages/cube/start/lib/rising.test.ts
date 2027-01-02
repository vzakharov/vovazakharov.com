import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { WithSold } from '@/cube/shared/backend-protocol';
import type { Purse } from '@/cube/entities/ledger';
import {
  arrivedHome,
  arrivedOn,
  decodeAddress,
  encodeAddress,
  lotMount,
  planted,
  roomAt,
  roomKey,
} from '@/cube/entities/world';
import { EYE_HEIGHT, plantedWalls } from '@/cube/features/player';

import {
  backFrom,
  backWhere,
  carriedTo,
  nearestRoom,
  risenFrom,
} from './rising';

const nearest = (from: string, ...rooms: string[]) =>
  nearestRoom(
    rooms.map((key) => roomAt(key)),
    roomAt(from),
  );

describe('nearestRoom', () => {
  it('takes the nearest floor before the nearest room of it', () => {
    assert.deepEqual(nearest('9/200/200', '7/50/50', '8/0/0'), roomAt('8/0/0'));
  });

  it('measures across a floor from under or over where they died', () => {
    assert.deepEqual(
      nearest('9/200/200', '8/0/0', '8/101/100', '8/40/90'),
      roomAt('8/101/100'),
    );
    assert.deepEqual(
      nearest('8/100/100', '9/10/10', '9/203/201', '9/240/200'),
      roomAt('9/203/201'),
    );
  });

  it('finds none among none', () => {
    assert.equal(nearest('9/1/1'), null);
  });
});

const purse = (...rooms: string[]): Purse => ({
  balance: 0,
  reserved: 0,
  matchboxes: [],
  pens: [],
  sheets: [],
  cubons: [],
  holdings: new Set(rooms),
  deeds: new Map(),
});

/** Those rooms sold, in that order. */
const soldIn = (...rooms: string[]): WithSold => ({
  sold: new Map(rooms.map((key, at) => [key, { seq: at + 1, owner: 'me' }])),
});

describe('risenFrom', () => {
  it('is asleep on the shore for who owns no room, or is not known', () => {
    assert.equal(
      risenFrom(roomAt('9/1/1'), purse(), soldIn()).ashore,
      'asleep',
    );
    assert.equal(risenFrom(roomAt('9/1/1'), null, soldIn()).ashore, 'asleep');
  });

  it('stands in the room bought', () => {
    const lots = soldIn('8/3/4');
    const risen = risenFrom(roomAt('9/1/1'), purse('8/3/4'), lots);
    const { ashore, pose, isHome } = risen;
    const room = roomAt('8/3/4');
    const board = lotMount(plantedWalls, lots, room);
    assert.deepEqual(pose, arrivedHome(room, board));
    assert.equal(ashore, null);
    assert.equal(isHome, true);
    assert.deepEqual([pose.n, pose.x, pose.y], [8, 3n, 4n]);
  });

  it('faces the board that says the room is theirs', () => {
    const lots = soldIn('8/3/4');
    const { pose } = risenFrom(roomAt('9/1/1'), purse('8/3/4'), lots);
    const { at } = lotMount(plantedWalls, lots, roomAt('8/3/4'));
    const way = Math.atan2(at.v - pose.v, at.u - pose.u);
    assert.ok(Math.abs(Math.sin((pose.yaw - way) / 2)) < 1e-9);
    assert.equal(pose.elevation, 0);
  });

  it('stands in the same room of a suite whichever of it is nearest', () => {
    const rooms = ['9/40/40', '9/41/40', '9/42/40', '9/200/200'];
    const near = (room: string) =>
      risenFrom(roomAt(room), purse(...rooms), soldIn(...rooms)).pose;
    const { n, y } = near('9/0/40');
    assert.deepEqual([n, y], [9, 40n]);
    assert.deepEqual(near('9/0/40'), near('9/80/40'));
    assert.equal(near('9/210/200').x, 200n);
  });

  it('is never in a room of theirs that a railway runs through', () => {
    const [lost, still] = ['20/300/400', '9/40/40'];
    const risen = (...rooms: string[]) =>
      risenFrom(roomAt(lost), purse(...rooms), soldIn(...rooms));
    assert.equal(risen(lost, still).pose.n, 9);
    assert.equal(risen(lost).ashore, 'asleep');
  });

  it('has an address a page can start from', async () => {
    const { pose, hatch, fell } = carriedTo(roomAt('8/3/4'));
    const at = { ...pose };
    const fragment = await encodeAddress(planted, {
      hatch,
      at,
      ...(fell !== undefined && { fell }),
    });
    const address = await decodeAddress(planted, fragment);
    assert.deepEqual([address?.at.x, address?.at.y], [3n, 4n]);
  });
});

const left = {
  room: '19/300/400',
  u: 0.31,
  v: 0.72,
  yaw: 2,
  eyeAbove: 0.2,
  scale: 0.5,
};

const shore = (ashore: 'awake' | 'asleep') => ({
  ...carriedTo(arrivedOn(1)),
  ashore,
});

describe('backWhere', () => {
  it('goes on from the very spot, on their feet and indoors', () => {
    const { pose, ashore, isHome } = backWhere(left);
    assert.equal(roomKey(pose), left.room);
    assert.notEqual(isHome, true);
    assert.deepEqual(
      [pose.u, pose.v, pose.yaw, pose.eyeAbove, pose.scale],
      [0.31, 0.72, 2, EYE_HEIGHT, 1],
    );
    assert.equal(ashore, null);
  });

  it('stands whoever left by a track on its bed', () => {
    const { pose } = backWhere({ ...left, room: '20/300/400' });
    assert.ok(Math.abs(pose.eyeAbove - (EYE_HEIGHT - 0.2)) < 1e-9);
  });

  it('keeps the seat of whoever left on a train, and has none for anyone else', () => {
    const aboard = {
      line: 7,
      train: 1,
      carriage: 2,
      ahead: 0.4,
      right: -0.1,
      turned: 3,
    } as const;
    const ridden = { ...left, room: '20/300/400', aboard };
    assert.deepEqual(backWhere(ridden).aboard, aboard);
    assert.deepEqual(backFrom(shore('asleep'), ridden, false).aboard, aboard);
    assert.equal(backWhere(left).aboard, undefined);
  });

  it('goes on from the island, awake, for whoever was there', () => {
    const { pose, ashore } = backWhere(null);
    assert.equal(pose.n, 1);
    assert.equal(ashore, 'awake');
  });
});

const cheatedTo = (n: number) => ({
  pose: arrivedOn(n),
  hatch: null,
  resumable: false,
  ashore: null,
});

describe('backFrom', () => {
  const spot = { u: 0.31, v: 0.72, yaw: 2, eyeAbove: EYE_HEIGHT, scale: 1 };

  it('goes on from the spot they left, on their feet, where the URL leads to no room', () => {
    for (const ashore of ['awake', 'asleep'] as const) {
      for (const isHunted of [false, true]) {
        const start = backFrom(shore(ashore), left, isHunted);
        assert.equal(start.ashore, null);
        assert.equal(start.resumable, true);
        assert.deepEqual(start.pose, {
          n: 19,
          x: 300n,
          y: 400n,
          elevation: 0,
          ...spot,
        });
      }
    }
  });

  it('is past its waking on the island for one who left there, unless the URL leads to a room', () => {
    for (const ashore of ['awake', 'asleep'] as const) {
      const start = backFrom(shore(ashore), 'ashore', false);
      assert.deepEqual(start, shore('awake'));
    }
    const elsewhere = carriedTo({ n: 19, x: 301n, y: 400n });
    assert.equal(backFrom(elsewhere, 'ashore', false), elsewhere);
  });

  it('follows any address of whoever nothing hunts, to where on the floor it says', () => {
    const near = carriedTo({ n: 19, x: 301n, y: 400n });
    assert.equal(backFrom(near, left, false), near);
    const cheated = cheatedTo(19);
    assert.equal(backFrom(cheated, left, false), cheated);
  });

  it('puts a hunted one’s address that lags a stride behind on the very spot, keeping its hatch', () => {
    const start = carriedTo({ n: 19, x: 301n, y: 400n });
    const hatch = { x: 1n, y: 2n };
    const back = backFrom({ ...start, hatch }, left, true);
    assert.equal(back.pose.x, 300n);
    assert.equal(back.pose.u, 0.31);
    assert.deepEqual(back.hatch, hatch);
  });

  it('has a hunted one back on the spot of a floor cheated to, and on no other floor of its own accord', () => {
    const back = backFrom(cheatedTo(19), left, true);
    assert.equal(back.pose.x, 300n);
    assert.equal(back.resumable, false);
    const other = cheatedTo(13);
    assert.equal(backFrom(other, left, true), other);
  });

  it('follows a hunted one’s address that leads elsewhere', () => {
    for (const room of [
      { n: 19, x: 320n, y: 400n },
      { n: 13, x: 300n, y: 400n },
    ]) {
      const start = carriedTo(room);
      assert.equal(backFrom(start, left, true), start);
    }
  });
});
