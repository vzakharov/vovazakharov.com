import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3, unit3 } from '@/gpu/shared/view';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { type Arch, ARCH_BOARD, PIER_WIDE } from '@/cube/shared/structure';

import { type DoorWall, minus, type Quad } from '../../room';
import { archedWall } from './arched-wall';

const WALL: DoorWall = { n: 20, x: 4n, y: 6n, isEast: true };
const [DARK, PALE, KEY] = [1, 2, 3];
const ARCH: Arch = {
  spring: 0.3,
  apex: 0.42,
  half: [
    [0, 0],
    [0.3, 0.8],
    [1, 1],
  ],
  blocks: [DARK, PALE],
  keystone: KEY,
};

const level = (): number => 0;
const quads = archedWall(WALL, ARCH, level);
const isIn =
  (x: bigint) =>
  ({ room }: Quad): boolean =>
    room.x === x;
const near = quads.filter(isIn(4n));
const far = quads.filter(isIn(5n));

/** What the corners of `some` are at, `acrossOf` telling how far each is out of the wall. */
const placesOf = (some: Quad[], acrossOf: (x: number) => number) =>
  some
    .map(({ corners, paint }) =>
      [
        paint,
        ...corners
          .map(([x, up, along]) =>
            [acrossOf(x), up, along].map((one) => one.toFixed(6)).join(','),
          )
          .toSorted(),
      ].join(' '),
    )
    .toSorted();

describe('an arch in a wall', () => {
  it('is the same from either of its rooms', () => {
    assert.equal(near.length + far.length, quads.length);
    assert.deepEqual(
      placesOf(near, (x) => 1 - x),
      placesOf(far, (x) => x),
    );
  });

  it('leaves its opening clear, but for the board over its crown', () => {
    for (const [, up, along] of quads.flatMap(({ corners }) => corners)) {
      assert.ok(up >= -1e-9 && up <= CEILING_HEIGHT + 1e-9);
      assert.ok(along >= -1e-9 && along <= 1 + 1e-9);
      const isBetween = Math.min(along, 1 - along) > PIER_WIDE + 1e-9;
      if (isBetween) assert.ok(up >= ARCH.spring - 1e-9);
    }
    const foot = ARCH_BOARD.hungAt - ARCH_BOARD.height / 2;
    const middles = quads.flatMap(({ corners }) =>
      corners.flatMap(([, up, along]) => (along === 0.5 ? up : [])),
    );
    assert.ok(Math.abs(Math.min(...middles) - foot) < 1e-9);
  });

  it('has its faces wound the way they look, none of them without a width', () => {
    for (const { corners, normal } of quads) {
      const [a, b, c, d] = corners;
      const over = cross3(minus(c, a), minus(d, b));
      assert.ok(Math.hypot(...over) > 1e-7);
      assert.ok(dot3(unit3(over), normal) > 0.99);
    }
  });

  it('is laid of blocks of its two colours by turns, under a board of the third', () => {
    const paints = new Set(quads.flatMap(({ paint }) => paint ?? []));
    assert.deepEqual(paints, new Set([DARK, PALE, KEY]));
  });

  it('goes down to the lower floor of a room that has one', () => {
    const lowered = archedWall(WALL, ARCH, ({ x }) => (x === 5n ? -0.2 : 0));
    const lowest = (some: Quad[]): number =>
      Math.min(...some.flatMap(({ corners }) => corners.map(([, up]) => up)));
    assert.ok(Math.abs(lowest(lowered.filter(isIn(5n))) + 0.2) < 1e-9);
    assert.ok(Math.abs(lowest(lowered.filter(isIn(4n)))) < 1e-9);
  });
});
