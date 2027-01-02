import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { type Room, roomAt, roomKey } from '../../room';
import { mazeDoored } from './doorway';
import { planted } from './planted';
import { suiteOf, suitesOf } from './suite';

const walls = mazeDoored(maze(planted));

const keysOf = (rooms: readonly Room[]): string[] =>
  rooms.map((room) => roomKey(room));

const suites = (...keys: string[]): string[][] =>
  suitesOf(
    walls,
    keys.map((key) => roomAt(key)),
  ).map((suite) => keysOf(suite));

describe('suitesOf', () => {
  it('has rooms that share sides as one, and those that meet at a corner as two', () => {
    assert.deepEqual(suites('9/4/4', '9/8/1', '9/5/4', '9/5/5', '9/6/6'), [
      ['9/4/4', '9/5/4', '9/5/5'],
      ['9/8/1'],
      ['9/6/6'],
    ]);
  });

  it('has two rooms as one where the corner they meet at is open to both', () => {
    const pair = ['42/171/31', '42/170/32'];
    assert.deepEqual(suites(...pair), [pair]);
    assert.deepEqual(suites(...pair.toReversed()), [pair]);
  });

  it('keeps a room the world has taken apart from those that are still there', () => {
    const rooms = ['9/4/4', '9/5/4', '9/6/4'].map((key) => roomAt(key));
    const taken = {
      ...walls,
      groundOf: ({ x }: Room) => (x > 4n ? 'tunnel' : 'station'),
    } as const;
    assert.deepEqual(
      suitesOf(taken, rooms).map((suite) => keysOf(suite)),
      [['9/4/4'], ['9/5/4', '9/6/4']],
    );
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
      const suite = suiteOf(walls, roomAt(key), (beside) =>
        keys.includes(beside),
      );
      assert.deepEqual(keysOf(suite), keys);
    }
  });
});
