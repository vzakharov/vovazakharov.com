import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DOORWAY_DRAWN, litIn } from './lit';
import type { Trod } from './shown';
import {
  type Mapped,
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
    const rights = boxes.map(({ left, width }) => left + width);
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

  it('passes a door through the doorway alone, whole within the light of the rooms', () => {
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
    const doorway = (DOORWAY_DRAWN.to - DOORWAY_DRAWN.from) * SIDE;
    assert.ok(Math.abs(way.width - doorway) < 1e-9);
    assert.ok(way.left > room.left);
    const [end, roomEnd] = [way, room].map(({ left, width }) => left + width);
    assert.ok(Math.abs((end ?? 0) - (roomEnd ?? 0)) < 1e-9);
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
