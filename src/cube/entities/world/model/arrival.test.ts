import assert from 'node:assert/strict';
import { it } from 'node:test';

import { lookingOut, wayOut } from './arrival';
import { type Doored, mazeDoored } from './doorway';
import { maze } from './maze';
import { planted } from './planted';
import { type Room, STEPS } from './room';
import { opens } from './rooms';

const walls = mazeDoored(maze(planted.seed));

/** The side of `STEPS` one looks at from `room`. */
const sideOf = (from: Doored, room: Room): number =>
  Math.round(lookingOut(from, [room]).yaw / (Math.PI / 2) + 4) % 4;

it('looks through an opening of the room wherever it has one, else at a door', () => {
  for (const n of [2, 7, 20]) {
    for (let at = 0; at < 100; at += 1) {
      const across = Math.min(10, 2 ** (n - 1));
      const x = BigInt(at % across);
      const y = BigInt(Math.floor(at / 10) % across);
      const room = { n, x, y };
      const isOpen = STEPS.map((step) => opens(walls, room, step));
      const side = sideOf(walls, room);
      assert.equal(isOpen[side], isOpen.includes(true), `${n}/${x}/${y}`);
    }
  }
});

it('looks the way that shows the most rooms', () => {
  // Open one room west and three east, a door to the south.
  const row: Doored = {
    isOpenEast: (_n, x) => x >= 4n && x < 8n,
    isOpenSouth: () => false,
    isDoor: ({ isEast }) => !isEast,
  };
  assert.equal(sideOf(row, { n: 9, x: 5n, y: 2n }), 0);
  assert.equal(sideOf(row, { n: 9, x: 7n, y: 2n }), 2);
  assert.equal(sideOf(row, { n: 9, x: 20n, y: 2n }), 1);
});

/** A room of the row the walls below open along. */
const at = (x: bigint): Room => ({ n: 9, x, y: 2n });

it('leaves a suite by an opening out of it, never by one between its rooms', () => {
  // Open all along the row from 5 to 8.
  const row: Doored = {
    isOpenEast: (_n, x) => x >= 5n && x < 8n,
    isOpenSouth: () => false,
    isDoor: () => false,
  };
  assert.deepEqual(wayOut(row, [at(5n), at(6n), at(7n)]), {
    room: at(7n),
    step: STEPS[0],
  });
  const { x, yaw } = lookingOut(row, [at(7n), at(8n)]);
  assert.deepEqual([x, yaw], [7n, Math.PI]);
});
