import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STRAIGHT } from '@/cube/entities/world';

import { DOORWAY_DRAWN, litIn } from './lit';
import type { Box } from './lit-shape';
import { TROD, type Trod } from './shown';
import {
  type Mapped,
  right,
  shown,
  SIDE,
  type Side,
  SIZE,
  type Standing,
} from './shown.test-kit';

/** What is lit, each by whether it is longer than a room, `[across, down]`. */
const lit = (mapped: Mapped, trod: Trod, standing?: Standing, size = SIZE) =>
  [...litIn(shown(mapped, standing, size), trod)].map(({ width, height }) => [
    width > SIDE,
    height > SIDE,
  ]);

const ROOM = [false, false];
const EAST = [true, false];
const SOUTH = [false, true];

/** Whether any of `boxes` lights a point so many rooms east and south of the middle one's middle. */
const isLitAt = (boxes: readonly Box[], east: number, south: number) => {
  const [x, y] = [200 + east * SIDE, 200 + south * SIDE];
  return boxes.some(
    (box) =>
      box.left < x && x < right(box) && box.top < y && y < box.top + box.height,
  );
};

describe('what the map lights of a room', () => {
  it('is its middle, clear of its walls', () => {
    const [box, ...more] = litIn(shown({ walked: [[0, 0]] }), 'walked');
    assert.ok(box !== undefined);
    assert.equal(more.length, 0);
    const { left, top, width, height } = box;
    assert.ok(width < SIDE && height === width);
    assert.ok(Math.abs(left + width / 2 - 200) < 1e-9);
    assert.ok(Math.abs(top + height / 2 - 200) < 1e-9);
  });

  it('goes on into the room beside it, up to the far edge of its middle', () => {
    const rooms = shown({
      walked: [
        [0, 0],
        [1, 0],
      ],
      sides: [[0, 0, 'east']],
    });
    const boxes = [...litIn(rooms, 'walked')];
    const rights = boxes.map((box) => right(box));
    assert.equal(boxes.length, 3);
    // The second room's middle, and half of what is lit of it.
    const [room] = boxes;
    assert.ok(room !== undefined);
    const edge = 200 + SIDE + room.width / 2;
    assert.ok(Math.abs(Math.max(...rights) - edge) < 1e-9);
  });

  it('stops at a wall, and passes a door opened', () => {
    const wall: Side = [0, 0, 'south'];
    const drawn: Mapped = {
      walked: [
        [0, 0],
        [0, 1],
      ],
      opened: [wall],
    };
    assert.deepEqual(lit(drawn, 'walked', [[wall, 'wall']]), [ROOM, ROOM]);
    assert.deepEqual(lit(drawn, 'walked', [[wall, 'door']]), [
      ROOM,
      SOUTH,
      ROOM,
    ]);
  });

  it('goes on where half of a wall is gone, clear of the half that is left', () => {
    const wall: Side = [0, 0, 'south'];
    const rooms = shown(
      {
        walked: [
          [0, 0],
          [0, 1],
        ],
        sides: [wall],
      },
      [[wall, 'wall']],
      SIZE,
      { ...STRAIGHT, stands: (_wall, half) => half === 0 },
    );
    const boxes = [...litIn(rooms, 'walked')];
    /** Whether it is lit so far along the wall, a pixel either side of it. */
    const isLitBy = (along: number): boolean =>
      [-1, 1].every((off) => isLitAt(boxes, along - 1 / 2, 1 / 2 + off / SIDE));
    const past = [0.25, 0.55, 0.8, 1].filter((along) => isLitBy(along));
    assert.deepEqual(past, [0.8, 1]);
  });

  it('narrows through a door, to end where its doorway does', () => {
    const door: Side = [0, 0, 'south'];
    const mapped: Mapped = {
      walked: [
        [0, 0],
        [0, 1],
      ],
      opened: [door],
    };
    const [room, way] = litIn(shown(mapped, [[door, 'door']]), 'walked');
    assert.ok(room !== undefined && way !== undefined);
    assert.ok(way.left > room.left && right(way) < right(room));
    const doorway = (DOORWAY_DRAWN.to - DOORWAY_DRAWN.from) * SIDE;
    assert.ok(way.width > doorway);
    const square = room.left + room.width / 2 - SIDE / 2;
    assert.ok(Math.abs(right(way) - (square + DOORWAY_DRAWN.to * SIDE)) < 1e-9);
  });

  it('shows a way as only seen where either of its rooms is', () => {
    const drawn = {
      walked: [[0, 0]],
      seen: [[1, 0]],
      sides: [[0, 0, 'east']],
    } as const;
    assert.deepEqual(lit(drawn, 'walked'), [ROOM]);
    assert.deepEqual(lit(drawn, 'seen'), [ROOM, EAST]);
  });

  it('reaches onto the canvas from a room just off it', () => {
    const narrow = { width: SIDE, height: SIDE };
    const drawn = {
      walked: [[-1, 0]],
      seen: [
        [0, 0],
        [9, 0],
      ],
      sides: [[-1, 0, 'east']],
    } as const;
    assert.deepEqual(lit(drawn, 'seen', [], narrow), [ROOM, EAST]);
  });
});

/** Four rooms round a corner, and the sides between them. */
const FOUR = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;
const BETWEEN = [
  [0, 0, 'east'],
  [0, 0, 'south'],
  [1, 0, 'south'],
  [0, 1, 'east'],
] as const satisfies readonly Side[];

/** Whether the corner the four meet at is lit. */
const isGroundLit = (mapped: Mapped, trod: Trod, standing?: Standing) =>
  isLitAt([...litIn(shown(mapped, standing), trod)], 1 / 2, 1 / 2);
/** How well that corner shows as known, where nothing is at the sides between the four. */
const groundOf = (mapped: Mapped): Trod[] =>
  TROD.filter((trod) => isGroundLit({ ...mapped, sides: BETWEEN }, trod));

/** Every tenth of a room along `count` of them in a row, short of the walls at either end. */
const along = (count: number): number[] =>
  Array.from({ length: 10 * count - 3 }, (_, i) => (i - 3) / 10);

describe('the ground between four rooms round a corner', () => {
  it('is lit with their paths, leaving no hole in a hall of three by two', () => {
    const hall = shown({
      walked: [...FOUR, [2, 0], [2, 1]],
      sides: [...BETWEEN, [1, 0, 'east'], [1, 1, 'east'], [2, 0, 'south']],
    });
    const boxes = [...litIn(hall, 'walked')];
    const holes = along(3).flatMap((east) =>
      along(2)
        .filter((south) => !isLitAt(boxes, east, south))
        .map((south) => [east, south]),
    );
    assert.deepEqual(holes, []);
    const byWalls = [
      [1, -0.4],
      [1, 1.4],
      [-0.4, 0.5],
      [2.4, 0.5],
    ] as const;
    assert.ok(!byWalls.some(([east, south]) => isLitAt(boxes, east, south)));
  });

  it('stays dark while any side between them is shut, has a door, or is not looked at or laid', () => {
    const all: Mapped = { walked: FOUR, sides: BETWEEN };
    for (const side of BETWEEN) {
      const sides = BETWEEN.filter((other) => other !== side);
      const opened: Mapped = { walked: FOUR, sides, opened: [side] };
      assert.ok(!isGroundLit(all, 'walked', [[side, 'wall']]));
      assert.ok(!isGroundLit(opened, 'walked', [[side, 'door']]));
      assert.ok(!isGroundLit({ walked: FOUR, sides }, 'walked'));
      assert.ok(!isGroundLit(all, 'walked', [[side, null]]));
    }
  });

  it('is known as the worst known of them is', () => {
    assert.deepEqual(groundOf({ walked: FOUR }), ['walked']);
    for (const room of FOUR) {
      const walked = FOUR.filter((other) => other !== room);
      assert.deepEqual(groundOf({ walked, seen: [room] }), ['seen']);
    }
  });
});
