import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { WallsAround } from '@/cube/entities/theme';
import {
  maze,
  mazeDoored,
  opens,
  type Room,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';

import { roomBy, wallsAbout } from './walls-about';

const walls = mazeDoored(maze({ seed: '8675309', maze: 0 }));

/** The rooms of a square of floor 12, away from its edges. */
const ROOMS = Array.from(
  { length: 900 },
  (_, i): Room => ({
    n: 12,
    x: BigInt(100 + (i % 30)),
    y: BigInt(100 + Math.floor(i / 30)),
  }),
);

/** The halves of a room's own four walls that stand, side by side. */
const halvesOf = ({ standsEast, standsSouth }: WallsAround) =>
  ([0, 1] as const).map((half) => [
    standsEast(0, 0, half),
    standsSouth(0, 0, half),
    standsEast(-1, 0, half),
    standsSouth(0, -1, half),
  ]);

describe('wallsAbout', () => {
  it('has whole walls on the sides a room with nothing slanted shuts', () => {
    const plain = ROOMS.filter((room) => {
      const about = wallsAbout(room, walls);
      const near = [-1, 0, 1].flatMap((east) =>
        [-1, 0, 1].flatMap((south) => about.cuts(east, south)),
      );
      return !near.includes(true);
    });
    assert.ok(plain.length > 100);
    for (const room of plain) {
      const shut = STEPS.map((step) => !opens(walls, room, step));
      assert.deepEqual(halvesOf(wallsAbout(room, walls)), [shut, shut]);
    }
  });

  it('has a corner that is cut off in one room gone past by the room across', () => {
    const opened = ROOMS.flatMap((room) =>
      walls.slants
        .cutsOf(room)
        .flatMap(({ corner, beyond }) =>
          beyond === null ? [] : [{ room, corner, beyond }],
        ),
    );
    assert.ok(opened.length > 10);
    for (const { room, corner, beyond } of opened) {
      assert.equal(wallsAbout(room, walls).cuts(0, 0)[corner], true);
      const across = turnedCorner(corner, 2);
      assert.equal(wallsAbout(beyond, walls).past[across], true);
    }
  });

  it('goes past no corner that is walled in', () => {
    const sealed = ROOMS.flatMap((room) =>
      walls.slants
        .cutsOf(room)
        .flatMap(({ corner, beyond }) =>
          beyond === null ? [{ room, corner }] : [],
        ),
    );
    assert.ok(sealed.length > 10);
    for (const { room, corner } of sealed) {
      const east = corner === 0 || corner === 3 ? 1 : -1;
      const south = corner === 0 || corner === 1 ? 1 : -1;
      const { past } = wallsAbout(roomBy(room, east, south), walls);
      assert.equal(past[turnedCorner(corner, 2)], false);
    }
  });

  it('asks nothing of what is off its floor', () => {
    const only = wallsAbout({ n: 1, x: 0n, y: 0n }, walls);
    assert.deepEqual(halvesOf(only), [
      [true, true, true, true],
      [true, true, true, true],
    ]);
    assert.deepEqual(only.past, [false, false, false, false]);
  });
});
