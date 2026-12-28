import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decodeBigInt } from 'dahnencode';

import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import { calledAs } from './called-as';
import { roomsOn } from './doorways.test-kit';
import { laidBy, maze } from './maze';
import { DEEPEST_FLOOR, fixedDiceOf } from './maze-dice';
import { CELL_LEVEL, CELL_SIDE } from './maze-lens';
import { diceBy, FLOORS, somewhere } from './maze-lens.test-kit';
import { cornerOf } from './maze-owners';
import { planted } from './planted';
import { cellsFrom, type Room } from './room';
import { roomNumber } from './room-number';

/** A name's letters, and which of the rooms that share them it is. */
function read(name: string): { letters: string; nth: number } {
  const [letters = '', nth = '1'] = name.split(' ');
  return { letters, nth: Number(nth) };
}

/** How many rooms come before the one `letters` stand for along the floor's line. */
const placeOf = (letters: string): bigint =>
  decodeBigInt(letters.toLowerCase());

const distinct = (names: readonly string[]): number => new Set(names).size;

describe('calledAs', () => {
  it('goes along the line on a floor that is one region, the first being B', () => {
    const rooms = roomsOn(5).toSorted((a, b) =>
      Number(roomNumber(a) - roomNumber(b)),
    );
    const names = rooms.map((room) => calledAs(room));
    assert.deepEqual(
      [1, 2, 3, 4, 20, 21, 101, 238].map((number) => names[number - 1]),
      ['B', 'C', 'D', 'F', 'Z', 'EB', 'CAB', 'DEX'],
    );
  });

  it('calls no two rooms of a floor alike', () => {
    for (const n of [1, 2, 5, 6, 7]) {
      const names = roomsOn(n).map((room) => calledAs(room));
      assert.equal(distinct(names), names.length, `floor ${n}`);
    }
  });

  it('numbers the rooms that share letters from 1, leaving the first bare', () => {
    const names = roomsOn(7).map((room) => calledAs(room));
    assert.ok(names.every((name) => !name.endsWith(' 1')));
    const sharing = Map.groupBy(
      names.map((name) => read(name)),
      ({ letters }) => letters,
    );
    assert.ok([...sharing.values()].some((alike) => alike.length > 2));
    for (const [letters, alike] of sharing) {
      assert.deepEqual(
        alike.map(({ nth }) => nth),
        alike.map((_, i) => i + 1),
        letters,
      );
    }
  });

  it('gives a region’s rooms the letters of its own stretch of the line', () => {
    const { ownerOf } = maze(planted);
    for (const n of [6, 7]) {
      const rooms = roomsOn(n);
      const astray = rooms.filter((room) => {
        const cell = { n: n - CELL_LEVEL, ...ownerOf(n, room) };
        const stretch = placeOf(read(calledAs(room)).letters) >> 8n;
        return stretch !== roomNumber(cell) - 1n;
      });
      // A few rooms the lens strands belong to a region beside their home's.
      assert.ok(astray.length < rooms.length / 500, `floor ${n}`);
    }
  });

  it('tells the last rooms of the deepest floor apart', () => {
    const last = 2n ** BigInt(DEEPEST_FLOOR - 1) - 1n;
    const names = [last, last - 1n].map((x) =>
      calledAs({ n: DEEPEST_FLOOR, x, y: 0n }),
    );
    for (const name of names)
      assert.match(name, /^[A-Z]+(?:-[A-Z]{6})+(?: \d+)?$/);
    assert.equal(distinct(names), 2);
  });

  for (const [name, dice] of diceBy('20261114')) {
    it(`calls no two rooms near one another alike, dice ${name}`, () => {
      const fixed = fixedDiceOf({ seed: '20261114', maze: 0 });
      const bent = laidBy(dice, fixed, name);
      const random = mulberry32(13);
      for (const n of FLOORS) {
        const corner = cornerOf(somewhere(random, n, 3n));
        const rooms = cellsFrom(corner, 2 * CELL_SIDE).map(
          (cell): Room => ({ n, ...cell }),
        );
        const names = rooms.map((room) => bent.calledAs(room));
        assert.equal(distinct(names), names.length, `floor ${n}`);
      }
    });
  }
});
