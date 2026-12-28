import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dot3 } from '@/gpu/shared/view';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';

import { DOORWAY_HEAD, type Facing, LEAF_HALF } from './door';
import { firstPortal } from './hint';
import { maze } from './maze';
import { plaqueOf, plaqueQuads, plaquesSeen } from './plaque';
import { roomBeyond } from './portal';
import { type Room, roomKey } from './room';
import type { View } from './rooms';

const rolled = maze({ seed: '8675309', maze: 0 });

const viewOf = (near: readonly Room[]): View => ({
  near,
  below: [],
  above: [],
  overhead: null,
  topmost: null,
});

const { wall } = firstPortal(rolled);
const faces: Facing[] = [
  { ...wall, toward: -1 },
  { ...wall, toward: 1 },
];

describe('plaqueOf', () => {
  it('writes both faces of a portal in one hand, each hung a little askew', () => {
    const [west, east] = faces.map((face) => plaqueOf(face));
    assert.ok(west && east);
    assert.equal(west.hand, east.hand);
    for (const { tilt } of [west, east]) assert.ok(Math.abs(tilt) <= 0.12);
  });
});

describe('plaqueQuads', () => {
  for (const face of faces) {
    it(`hangs the plank facing into its room, toward ${String(face.toward)}`, () => {
      const plaque = plaqueOf(face);
      const { plank, cords } = plaqueQuads(plaque);
      assert.deepEqual(roomKey(plank.room), roomKey(roomBeyond(plaque)));
      const [east, , south] = plank.normal;
      const into = face.isEast ? east : south;
      assert.ok(into * face.toward > 0.99, `normal ${String(plank.normal)}`);
      const [bottomLeft, bottomRight, topRight, topLeft] = plank.corners;
      const up = (corner: typeof topLeft) => corner[1];
      assert.ok(up(topLeft) < DOORWAY_HEAD && up(topRight) < DOORWAY_HEAD);
      assert.ok(up(bottomLeft) > DOORWAY_HEAD / 2);
      const axis = face.isEast ? 2 : 0;
      const middle = (bottomLeft[axis] + bottomRight[axis]) / 2;
      assert.ok(Math.abs(middle - DOORWAY_CUT.middle) < 0.01);
      assert.ok(
        Math.abs(dot3(plank.normal, [0, 1, 0])) < 1e-9,
        'the plank hangs upright',
      );
      // On its own side of the wall's line, inside the shut leaf, in its room's frame.
      for (const corner of plank.corners) {
        const off = corner[face.isEast ? 0 : 2];
        const fromLine = face.toward === 1 ? off : 1 - off;
        assert.ok(fromLine > 0 && fromLine < LEAF_HALF, `off ${String(off)}`);
      }
      assert.equal(cords.length, 12);
      for (const cord of cords) assert.equal(cord.room, plank.room);
    });
  }
});

describe('plaquesSeen', () => {
  const rooms = faces.map((face) => roomBeyond(face));

  it('offers a plaque facing into each room in view a portal stands in', () => {
    const seen = plaquesSeen(rolled, viewOf(rooms)).filter(
      ({ n, x, y, isEast }) =>
        n === wall.n && x === wall.x && y === wall.y && isEast === wall.isEast,
    );
    assert.deepEqual(
      seen.map((plaque) => roomKey(roomBeyond(plaque))),
      rooms.map((room) => roomKey(room)),
    );
  });

  it('offers none where no portal is', () => {
    assert.deepEqual(plaquesSeen(rolled, viewOf([{ n: 3, x: 1n, y: 1n }])), []);
  });
});
