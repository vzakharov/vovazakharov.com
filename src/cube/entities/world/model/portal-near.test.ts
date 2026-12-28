import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';

import { maze } from './maze';
import { doorwayMiddle, portalNear } from './portal-near';
import { portalAt, portalsOf } from './portals';
import type { Room } from './room';
import { isSameWall } from './wall-frame';

const rolled = maze({ seed: '8675309', maze: 0 });
const N = 8;
const REACH = 2;

const inSquare = (room: Room, x: bigint, y: bigint): boolean =>
  x >= room.x - 2n && x <= room.x + 2n && y >= room.y - 2n && y <= room.y + 2n;

describe('doorwayMiddle', () => {
  it('stands in the wall’s line, halfway up the doorway', () => {
    const room = { n: N, x: 4n, y: 4n };
    const up = DOORWAY_CUT.height / 2;
    assert.deepEqual(doorwayMiddle(room, { ...room, isEast: true }), [
      1,
      up,
      DOORWAY_CUT.middle,
    ]);
    assert.deepEqual(doorwayMiddle(room, { ...room, x: 2n, isEast: false }), [
      DOORWAY_CUT.middle - 2,
      up,
      1,
    ]);
  });
});

/** How far a point of a room's frame lies from the room's middle, across the floor. */
const far = ([east, , south]: readonly number[]): number =>
  Math.hypot((east ?? 0) - 0.5, (south ?? 0) - 0.5);

describe('portalNear', () => {
  const portals = portalsOf(rolled, N);

  it('finds the portal of a room’s own wall, or one nearer', () => {
    for (const { wall } of portals.slice(0, 20)) {
      const { x, y } = wall;
      const room = { n: N, x, y };
      const near = portalNear(rolled, room, REACH);
      assert.ok(near !== null);
      assert.ok(
        far(doorwayMiddle(room, near)) <= far(doorwayMiddle(room, wall)),
      );
    }
  });

  it('answers a portal of a room inside the square, or null when none has one', () => {
    let empty = 0;
    const rooms = 324;
    for (let i = 0; i < rooms; i += 1) {
      const [column, row] = [BigInt(i % 18), BigInt(Math.floor(i / 18))];
      const room = { n: N, x: 7n * column + 3n, y: 7n * row + 5n };
      const near = portalNear(rolled, room, REACH);
      const bordering = portals.filter(
        ({ wall: { x, y, isEast } }) =>
          inSquare(room, x, y) ||
          (isEast ? inSquare(room, x + 1n, y) : inSquare(room, x, y + 1n)),
      );
      if (near === null) {
        empty += 1;
        assert.equal(bordering.length, 0);
        continue;
      }
      assert.ok(portalAt(rolled, near) !== null);
      assert.ok(bordering.some(({ wall }) => isSameWall(wall, near)));
    }
    assert.ok(empty > 0 && empty < rooms);
  });

  it('is the same answer asked twice', () => {
    const room = { n: N, x: 20n, y: 30n };
    assert.deepEqual(
      portalNear(rolled, room, REACH),
      portalNear(maze({ seed: '8675309', maze: 0 }), room, REACH),
    );
  });
});
