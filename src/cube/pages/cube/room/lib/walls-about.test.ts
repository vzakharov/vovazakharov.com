import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { WallsAround } from '@/cube/entities/theme';
import {
  maze,
  mazeDoored,
  opens,
  type Room,
  roomKey,
  stepped,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';

import { wallsAbout } from './walls-about';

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
      return [-1, 0, 1].every((east) =>
        [-1, 0, 1].every((south) => about.slant(east, south) === null),
      );
    });
    assert.ok(plain.length > 100);
    for (const room of plain) {
      const shut = STEPS.map((step) => !opens(walls, room, step));
      assert.deepEqual(halvesOf(wallsAbout(room, walls)), [shut, shut]);
    }
  });

  it('tells through which side of a room the floor behind its slanted wall went', () => {
    const cuts = ROOMS.flatMap((room) =>
      walls.slants.cutsOf(room).map((cut) => ({ room, ...cut })),
    );
    assert.ok(cuts.some(({ beyond }) => beyond === null));
    assert.ok(cuts.some(({ beyond }) => beyond !== null));
    for (const { room, corner, beyond } of cuts) {
      const slant = wallsAbout(room, walls).slant(0, 0);
      assert.equal(slant?.corner, corner);
      const { givenThrough } = slant;
      if (beyond === null || givenThrough === null) {
        assert.equal(beyond, givenThrough);
        continue;
      }
      assert.ok([corner, turnedCorner(corner, 1)].includes(givenThrough));
      const taker = stepped(room, STEPS[givenThrough]);
      assert.equal(roomKey(taker), roomKey(beyond));
      const [east, south] = STEPS[turnedCorner(givenThrough, 2)];
      assert.deepEqual(wallsAbout(beyond, walls).slant(east, south), slant);
    }
  });

  it('asks nothing of what is off its floor', () => {
    const only = wallsAbout({ n: 1, x: 0n, y: 0n }, walls);
    assert.deepEqual(halvesOf(only), [
      [true, true, true, true],
      [true, true, true, true],
    ]);
    assert.equal(only.slant(0, 0), null);
  });
});
