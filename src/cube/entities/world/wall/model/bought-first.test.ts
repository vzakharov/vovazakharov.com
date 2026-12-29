import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { cellsFrom, type Room, roomKey, stepped, STEPS } from '../../room';
import { boughtFirst, turnsIn } from './bought-first';
import { type Slants, turnedCorner } from './corner';
import { mazeDoored } from './doorway';
import { planted } from './planted';

const { slants } = mazeDoored(maze(planted));

/** The planted rooms of floor 42 about two that share a corner’s floor, south-west and north-east of it. */
const ROOMS: Room[] = cellsFrom({ x: 150n, y: 10n }, 40).map((cell) => ({
  n: 42,
  ...cell,
}));

const boughtBy = (...rooms: Room[]): Slants =>
  boughtFirst(
    slants,
    turnsIn({
      sold: new Map(
        rooms.map((room, at) => [roomKey(room), { owner: 'me', seq: at + 1 }]),
      ),
    }),
  );

/** Whose floor the corners cut off `square` are, null for each walled in. */
const takersIn = ({ cutsOf }: Slants, square: Room): Array<string | null> =>
  cutsOf(square).map(({ beyond }) => beyond && roomKey(beyond));

/** Each square with a corner open to the two rooms beside it, and those. */
const shared = ROOMS.flatMap((square) =>
  slants
    .cutsOf(square)
    .filter(({ beyond }) => beyond !== null)
    .map(({ corner }) => ({
      square,
      beside: [
        stepped(square, STEPS[corner]),
        stepped(square, STEPS[turnedCorner(corner, 1)]),
      ] as const,
    })),
);

describe('a corner open to the two rooms beside it', () => {
  it('is the floor of whichever was bought first', () => {
    assert.ok(shared.length > 10);
    for (const { square, beside } of shared) {
      const [one, other] = beside;
      const [first, second] = [[roomKey(one)], [roomKey(other)]];
      assert.deepEqual(takersIn(boughtBy(one), square), first);
      assert.deepEqual(takersIn(boughtBy(one, other), square), first);
      assert.deepEqual(takersIn(boughtBy(other), square), second);
      assert.deepEqual(takersIn(boughtBy(other, one), square), second);
    }
  });

  it('is whose it was while neither is bought, whatever else is', () => {
    for (const { square, beside } of shared) {
      const others = ROOMS.filter(
        (room) => !beside.some((one) => roomKey(one) === roomKey(room)),
      );
      assert.deepEqual(
        takersIn(boughtBy(...others.slice(0, 50), square), square),
        takersIn(slants, square),
      );
    }
  });
});

it('a corner walled in stays nobody’s, whatever is bought', () => {
  const sealed = ROOMS.filter((room) =>
    slants.cutsOf(room).some(({ beyond }) => beyond === null),
  );
  assert.ok(sealed.length > 0);
  const all = boughtBy(...ROOMS);
  for (const room of sealed) assert.deepEqual(takersIn(all, room), [null]);
});
