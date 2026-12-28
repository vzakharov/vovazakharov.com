import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Room, roomAt, roomKey } from './room';
import { joinedTo, suiteOf, suitesOf } from './suite';

const keysOf = (rooms: readonly Room[]): string[] =>
  rooms.map((room) => roomKey(room));

const suites = (...keys: string[]): string[][] =>
  suitesOf(keys.map((key) => roomAt(key))).map((suite) => keysOf(suite));

describe('suitesOf', () => {
  it('has rooms that share sides as one, and those that meet at a corner as two', () => {
    assert.deepEqual(suites('9/4/4', '9/8/1', '9/5/4', '9/5/5', '9/6/6'), [
      ['9/4/4', '9/5/4', '9/5/5'],
      ['9/8/1'],
      ['9/6/6'],
    ]);
  });

  it('keeps floors apart, and finds none among none', () => {
    assert.deepEqual(suites('9/4/4', '10/4/4'), [['9/4/4'], ['10/4/4']]);
    assert.deepEqual(suites(), []);
  });
});

describe('suiteOf', () => {
  it('is the same from whichever of its rooms it is asked', () => {
    const keys = ['9/4/4', '9/5/4', '9/6/4', '9/5/5'];
    for (const key of keys) {
      const suite = suiteOf(roomAt(key), (beside) => keys.includes(beside));
      assert.deepEqual(keysOf(suite), keys);
    }
  });
});

describe('joinedTo', () => {
  it('tells the rooms of the suite around one, by its sides and its corners', () => {
    const keys = new Set(['9/5/5', '9/6/5', '9/5/6', '9/4/4']);
    const [none, all] = [false, true];
    assert.deepEqual(
      joinedTo(roomAt('9/5/5'), (key) => keys.has(key)),
      {
        beside: [all, all, none, none],
        across: [none, none, all, none],
      },
    );
  });
});
