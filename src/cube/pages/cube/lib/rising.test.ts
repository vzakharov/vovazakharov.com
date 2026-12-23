import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  decodeAddress,
  encodeAddress,
  planted,
  type Purse,
  roomAt,
} from '@/cube/entities/world';

import { carriedTo, nearestRoom, risenFrom } from './rising';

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

const MOUNT = { at: { u: 0, v: 0.5 }, facing: { u: 1, v: 0 }, onPost: false };

const purse = (...rooms: string[]): Purse => ({
  balance: 0,
  matchboxes: [],
  holdings: new Map(rooms.map((key) => [key, MOUNT])),
});

describe('risenFrom', () => {
  it('is asleep on the shore for who owns no room, or is not known', () => {
    assert.equal(risenFrom(roomAt('9/1/1'), purse()).ashore, 'asleep');
    assert.equal(risenFrom(roomAt('9/1/1'), null).ashore, 'asleep');
  });

  it('stands in the room bought', () => {
    const { ashore, pose } = risenFrom(roomAt('9/1/1'), purse('8/3/4'));
    assert.equal(ashore, null);
    assert.deepEqual([pose.n, pose.x, pose.y], [8, 3n, 4n]);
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
