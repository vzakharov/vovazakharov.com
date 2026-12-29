import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { outlineOf } from './lit-shape';
import type { Trod } from './shown';
import {
  type Mapped,
  right,
  shown,
  shutIn,
  SIDE,
  type Side,
  SIZE,
  slanting,
  type Standing,
} from './shown.test-kit';
import { dimmedIn, seamsIn, squaresIn } from './squares';

/** The north-west corner of the middle room, each way. */
const CORNER = 200 - SIDE / 2;
/** Every side of the middle room but its south one, and of the room east of it. */
const BUT_SOUTH: readonly Side[] = [
  [0, 0, 'east'],
  [-1, 0, 'east'],
  [0, -1, 'south'],
  [1, 0, 'east'],
  [1, -1, 'south'],
  [1, 0, 'south'],
];
const PAIR: Mapped = {
  walked: [
    [0, 0],
    [1, 0],
  ],
  sides: BUT_SOUTH,
};
const rounds = (mapped: Mapped, standing: Standing = shutIn(mapped)) =>
  [...dimmedIn(shown(mapped, standing))].filter(({ isRound }) => isRound);

describe('rooms lit whole', () => {
  it('take all of their squares, by how well they are known', () => {
    const rooms = shown({ walked: [[0, 0]], seen: [[1, 0]], sides: BUT_SOUTH });
    const square = {
      left: CORNER,
      top: CORNER,
      width: SIDE,
      height: SIDE,
      within: [],
    };
    assert.deepEqual(squaresIn(rooms, 'walked'), [square]);
    const beside = { ...square, left: CORNER + SIDE };
    assert.deepEqual(squaresIn(rooms, 'seen'), [beside]);
  });

  it('end at a slanted wall, and go on behind one across a corner of the room beside', () => {
    const joined: readonly Side[] = [
      [0, 0, 'east'],
      [1, 0, 'south'],
    ];
    const rooms = shown(
      {
        walked: [
          [0, 1],
          [0, 0],
          [1, 1],
        ],
        sides: [...joined, [0, 0, 'south'], [0, 1, 'east']],
      },
      joined.map((side) => [side, 'wall']),
      SIZE,
      slanting({ at: [1, 0], corner: 1, isSealed: false }),
    );
    const corners = (trod: Trod) =>
      squaresIn(rooms, trod).map((shape) => outlineOf(shape).length);
    assert.deepEqual(corners('walked'), [4, 4, 4, 3]);
    const long = [...seamsIn(rooms)].map(({ width, height }) =>
      Math.max(width, height),
    );
    assert.deepEqual(
      long.toSorted((one, other) => one - other),
      [SIDE / 2, SIDE / 2, SIDE, SIDE],
      'half as long where a wall has lost half',
    );
  });

  it('have one line between two open to each other, and none along a wall or a door', () => {
    const [seam, ...more] = seamsIn(shown(PAIR));
    assert.ok(seam !== undefined);
    assert.equal(more.length, 0);
    assert.equal(seam.height, SIDE);
    assert.ok(Math.abs(seam.left + seam.width / 2 - CORNER - SIDE) < 1e-9);
    const opened: Mapped = { ...PAIR, opened: [[0, 0, 'east']] };
    for (const stands of ['wall', 'door'] as const) {
      const rooms = shown(opened, [[[0, 0, 'east'], stands]]);
      assert.equal([...seamsIn(rooms)].length, 0);
    }
  });
});

describe('the light of a room lit whole goes out', () => {
  it('along all of a side nobody has looked at', () => {
    const met: Mapped = { walked: [[0, 0]], sides: BUT_SOUTH };
    const [south, ...more] = dimmedIn(shown(met, shutIn(met)));
    assert.ok(south !== undefined);
    assert.equal(more.length, 0);
    const { left, width, gone, isRound } = south;
    assert.deepEqual([left, width, isRound], [CORNER, SIDE, false]);
    assert.deepEqual(gone, { x: 200, y: CORNER + SIDE });
  });

  it('round the end of that side in the room open to it', () => {
    const [end, ...more] = rounds(PAIR);
    assert.ok(end !== undefined);
    assert.equal(more.length, 0);
    assert.deepEqual(end.gone, { x: CORNER + SIDE, y: CORNER + SIDE });
    assert.equal(end.left, CORNER + SIDE);
    assert.ok(right(end) < CORNER + 1.2 * SIDE);
  });

  it('but not past a wall', () => {
    assert.equal(
      rounds(PAIR, [...shutIn(PAIR), [[0, 0, 'east'], 'wall']]).length,
      0,
    );
  });

  it('round that end from two rooms away, where the way turns', () => {
    // The middle room opens east, that one south, and nobody has looked west from there.
    const turned: Mapped = {
      walked: [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
      sides: [...BUT_SOUTH, [0, 0, 'south'], [1, 1, 'east'], [1, 1, 'south']],
    };
    const ends = rounds(turned);
    const corner = { x: CORNER + SIDE, y: CORNER + SIDE };
    const there = ends.filter(
      ({ gone }) => gone.x === corner.x && gone.y === corner.y,
    );
    assert.equal(there.length, 2);
    assert.equal(ends.length, 2);
  });
});
