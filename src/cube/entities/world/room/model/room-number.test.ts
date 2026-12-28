import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEEPEST_FLOOR } from '../../maze';
import { parent } from '../../wall';
import type { Room } from './room';
import { calledAs, roomNumber } from './room-number';

/** Every room of floor `n`, in the order of their numbers. */
function numbered(n: number): Room[] {
  const across = 2 ** (n - 1);
  return Array.from({ length: across ** 2 }, (_, i) => ({
    n,
    x: BigInt(i % across),
    y: BigInt(Math.floor(i / across)),
  })).toSorted((a, b) => Number(roomNumber(a) - roomNumber(b)));
}

describe('roomNumber', () => {
  it('counts every room of a floor once, from 1', () => {
    for (const n of [1, 2, 5]) {
      assert.deepEqual(
        numbered(n).map((room) => Number(roomNumber(room))),
        Array.from({ length: 4 ** (n - 1) }, (_, i) => i + 1),
      );
    }
  });

  it('gives numbers in a row to rooms side by side', () => {
    const rooms = numbered(6);
    for (const [i, { x, y }] of rooms.entries()) {
      const next = rooms[i + 1];
      if (next === undefined) continue;
      assert.equal(
        Math.abs(Number(next.x - x)) + Math.abs(Number(next.y - y)),
        1,
      );
    }
  });

  it('numbers the four rooms under room k from 4k - 3 to 4k', () => {
    for (const room of numbered(5)) {
      assert.equal((roomNumber(room) + 3n) / 4n, roomNumber(parent(room)));
    }
  });

  it('ends with a corner of the deepest floor', () => {
    const last = 2n ** BigInt(DEEPEST_FLOOR - 1) - 1n;
    assert.equal(
      roomNumber({ n: DEEPEST_FLOOR, x: last, y: 0n }),
      4n ** BigInt(DEEPEST_FLOOR - 1),
    );
  });
});

describe('calledAs', () => {
  it('is the room’s place along the curve in letters, the first being B', () => {
    const rooms = numbered(7);
    const called = (number: number) => {
      const room = rooms[number - 1];
      assert.ok(room);
      return calledAs(room);
    };
    assert.deepEqual(
      [1, 2, 3, 4, 20, 21, 101, 238, 2001].map((number) => called(number)),
      ['B', 'C', 'D', 'F', 'Z', 'EB', 'CAB', 'DEX', 'CBAB'],
    );
  });

  it('calls no two rooms of a floor alike', () => {
    for (const n of [1, 2, 7]) {
      const rooms = numbered(n);
      const names = new Set(rooms.map((room) => calledAs(room)));
      assert.equal(names.size, rooms.length);
    }
  });

  it('tells the last rooms of the deepest floor apart', () => {
    const last = 2n ** BigInt(DEEPEST_FLOOR - 1) - 1n;
    const names = [last, last - 1n].map((x) =>
      calledAs({ n: DEEPEST_FLOOR, x, y: 0n }),
    );
    for (const name of names) assert.match(name, /^[A-Z]+(?:-[A-Z]{6})+$/);
    assert.equal(new Set(names).size, 2);
  });
});
