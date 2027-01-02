import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { MetroRoom } from './rooms';
import { type Behind, servicePassages } from './service';

/** Rooms by the openings between them, each `[one, other]`. */
function passagesFrom(
  starts: readonly MetroRoom[],
  openings: readonly (readonly [MetroRoom, MetroRoom])[],
  more: Partial<Behind> = {},
): MetroRoom[] {
  const beside = new Map<MetroRoom, MetroRoom[]>();
  const open = (from: MetroRoom, to: MetroRoom): void => {
    beside.set(from, [...(beside.get(from) ?? []), to]);
  };
  for (const [one, other] of openings) {
    open(one, other);
    open(other, one);
  }
  const rooms = servicePassages(starts, {
    beside,
    waysOut: () => 0,
    isPublic: () => false,
    ...more,
  });
  return [...rooms].toSorted((a, b) => a - b);
}

/** A part of the maze too large for a dead end, entered at `from`. */
const mazeFrom = (from: MetroRoom): [MetroRoom, MetroRoom][] =>
  Array.from({ length: 6 }, (_, nth) => [from + nth, from + nth + 1]);

describe('the service passage behind a tunnel’s door', () => {
  it('goes on for as long as there is one way, up to the first choice', () => {
    assert.deepEqual(
      passagesFrom(
        [1],
        [
          [1, 2],
          [2, 3],
          [3, 4],
          [4, 10],
          [4, 20],
          ...mazeFrom(10),
          ...mazeFrom(20),
        ],
      ),
      [1, 2, 3],
    );
  });

  it('has the ways out of its first room for no choice, and follows each', () => {
    assert.deepEqual(
      passagesFrom(
        [1],
        [
          [1, 2],
          [2, 10],
          [2, 20],
          [1, 3],
          [3, 4],
          [4, 30],
          [4, 40],
          ...[10, 20, 30, 40].flatMap((from) => mazeFrom(from)),
        ],
      ),
      [1, 3],
    );
  });

  it('takes in the dead ends off it', () => {
    assert.deepEqual(
      passagesFrom(
        [1],
        [
          [1, 2],
          [2, 5],
          [5, 6],
          [2, 3],
          [3, 10],
          [3, 20],
          ...mazeFrom(10),
          ...mazeFrom(20),
        ],
      ),
      [1, 2, 5, 6],
    );
  });

  it('has an opening into the region beside for a way on', () => {
    const openings = [[1, 2], [2, 3], ...mazeFrom(3)] as [number, number][];
    assert.ok(passagesFrom([1], openings).includes(3));
    assert.deepEqual(
      passagesFrom([1], openings, { waysOut: (room) => (room === 3 ? 1 : 0) }),
      [1, 2],
    );
  });

  it('leaves everybody the rooms at a station’s door', () => {
    const isPublic = (room: MetroRoom): boolean => room === 2 || room === 7;
    assert.deepEqual(
      passagesFrom(
        [1, 7],
        [
          [1, 2],
          [2, 3],
          [7, 8],
        ],
        { isPublic },
      ),
      [1],
    );
  });
});
