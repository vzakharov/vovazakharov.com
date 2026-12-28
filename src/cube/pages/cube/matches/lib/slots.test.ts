import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  laidOut,
  matchesIn,
  matchesLeft,
  slotKeyOf,
  successorOf,
} from './slots';

/** Boxes with so many matches in each, found in rooms numbered from 0. */
const found = (...counts: number[]) =>
  counts.map((matches, i) => ({ room: `9/0/${String(i)}`, matches }));

const keysOf = (boxes: ReturnType<typeof found>, out: string | null = null) =>
  boxes.map(({ room }) => slotKeyOf(boxes, room, out));

/** The rooms of the boxes laid out at hand, and of the empties apart from them. */
const roomsOf = (counts: number[], out: string | null = null) => {
  const { atHand, empties } = laidOut(found(...counts), out);
  return [atHand, empties].map((lot) => lot.map(({ room }) => room));
};

describe('slotKeyOf', () => {
  it('is a number’s for each of the first nine with matches in them', () => {
    const full = found(...Array.from({ length: 11 }, () => 1));
    assert.deepEqual(
      keysOf(full.slice(0, 9)),
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(String),
    );
    for (const room of ['9/0/9', '9/0/10', '8/0/0']) {
      assert.equal(slotKeyOf(full, room, null), null);
    }
  });

  it('passes the empties by, but for the one in the hands', () => {
    const boxes = found(3, 0, 5, 0);
    assert.deepEqual(keysOf(boxes), ['1', null, '2', null]);
    assert.deepEqual(keysOf(boxes, '9/0/1'), ['1', '2', '3', null]);
  });
});

describe('laidOut', () => {
  it('has the empties apart, each lot in the order it was found', () => {
    assert.deepEqual(roomsOf([0, 3, 0, 5]), [
      ['9/0/1', '9/0/3'],
      ['9/0/0', '9/0/2'],
    ]);
    assert.deepEqual(roomsOf([]), [[], []]);
  });

  it('has an empty box in the hands among those with matches', () => {
    assert.deepEqual(roomsOf([0, 3, 0], '9/0/2'), [
      ['9/0/1', '9/0/2'],
      ['9/0/0'],
    ]);
  });
});

describe('matchesIn', () => {
  it('is what all the boxes hold together', () => {
    assert.equal(matchesIn(found(4, 0, 2)), 6);
    assert.equal(matchesIn([]), 0);
  });
});

describe('successorOf', () => {
  it('is the next found with a match in it, going round to the first', () => {
    const boxes = found(4, 0, 0, 2, 0);
    assert.equal(successorOf(boxes, '9/0/0'), '9/0/3');
    assert.equal(successorOf(boxes, '9/0/3'), '9/0/0');
    assert.equal(successorOf(boxes, '9/0/4'), '9/0/0');
  });

  it('is nothing where no other has any', () => {
    assert.equal(successorOf(found(0, 2, 0), '9/0/1'), null);
    assert.equal(successorOf([], '9/0/1'), null);
  });
});

describe('matchesLeft', () => {
  it('is what the box in the hands has, and what all of them do', () => {
    const boxes = found(4, 0, 2);
    assert.deepEqual(matchesLeft(boxes, '9/0/2'), { left: 2, total: 6 });
    assert.deepEqual(matchesLeft(boxes, '9/0/1'), { left: 0, total: 6 });
  });

  it('is nothing with no box in the hands, or one the player has not got', () => {
    assert.equal(matchesLeft(found(4), null), null);
    assert.equal(matchesLeft(found(4), '1/1/1'), null);
  });
});
