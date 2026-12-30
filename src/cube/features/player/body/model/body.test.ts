import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  type Corner,
  CORNER_AT,
  type Cut,
  isPast,
  maze,
  mazeDoored,
  type Pose,
  type Room,
  roomKey,
  standsOn,
} from '@/cube/entities/world';

import { closedWalls, walk } from './body';

const walls = mazeDoored(maze({ seed: '8675309', maze: 0 }));
const { cutsOf } = walls.slants;
const FLOOR = 5;
const NEAR = 1e-9;

const inMiddle = (room: Room): Pose => ({
  ...room,
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
  elevation: 0,
});

const ROOMS: readonly Room[] = Array.from({ length: 32 * 32 }, (_, i) => ({
  n: FLOOR,
  x: BigInt(i % 32),
  y: BigInt(Math.floor(i / 32)),
}));

/** The rooms of the floor cut across one corner alone, with the cut. */
const cutRooms = ROOMS.flatMap((room) => {
  const [cut, more] = cutsOf(room);
  return cut === undefined || more !== undefined ? [] : [{ room, cut }];
});

/** Where a body walking `far` room sides from the middle of `room`, straight at its `corner`, ends. */
function walkedAt(room: Room, corner: Corner, far: number): Pose {
  const { u, v } = CORNER_AT[corner];
  const along = far * Math.SQRT1_2;
  return walk(
    inMiddle(room),
    Math.sign(u - 0.5) * along,
    Math.sign(v - 0.5) * along,
    walls,
  );
}

/** How far `at` is from the nearest wall it can touch. */
const clearance = (at: Pose): number =>
  Math.min(
    ...closedWalls(at, walls).map(({ a, b }) => {
      const [du, dv] = [b.u - a.u, b.v - a.v];
      const on = ((at.u - a.u) * du + (at.v - a.v) * dv) / (du * du + dv * dv);
      const t = Math.min(1, Math.max(0, on));
      return Math.hypot(at.u - a.u - t * du, at.v - a.v - t * dv);
    }),
  );

/** Whether `at` is in a corner nothing leads into. */
const isWalledIn = (at: Pose): boolean =>
  cutsOf(at).some(
    ({ corner, beyond }) => beyond === null && isPast(at, corner),
  );

describe('walk among slanted walls', () => {
  it('stops at a body’s radius from a slanted wall met head on', () => {
    assert.ok(cutRooms.length > 0);
    for (const { room, cut } of cutRooms) {
      const end = walkedAt(room, cut.corner, 2);
      assert.equal(roomKey(end), roomKey(room));
      const at = CORNER_AT[cut.corner];
      // The wall crosses the diagonal half way from the middle to the corner.
      const left = Math.hypot(end.u - at.u, end.v - at.v) - Math.SQRT1_2 / 2;
      assert.ok(Math.abs(left - BODY_RADIUS) < NEAR, `${left}`);
    }
  });

  it('comes into a corner that went to a room beside it from there', () => {
    const opened = cutRooms.filter(
      (one): one is { room: Room; cut: Cut & { beyond: Room } } =>
        one.cut.beyond !== null,
    );
    assert.ok(opened.length > 0);
    for (const { room, cut } of opened) {
      // A sixth of a side from both of the corner's own sides.
      const { u, v } = CORNER_AT[cut.corner];
      const start = inMiddle(cut.beyond);
      const end = walk(
        start,
        Number(room.x - start.x) + (u * 4 + 1) / 6 - start.u,
        Number(room.y - start.y) + (v * 4 + 1) / 6 - start.v,
        walls,
      );
      assert.equal(roomKey(end), roomKey(room));
      assert.ok(isPast(end, cut.corner));
      assert.equal(roomKey(standsOn(walls.slants, end)), roomKey(cut.beyond));
    }
  });

  it('goes through no wall and into no corner walled in, however it strays', () => {
    // A turn that never comes round to a heading it had.
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (const [index, { room }] of cutRooms.entries()) {
      let at = inMiddle(room);
      for (let stride = 0; stride < 60; stride += 1) {
        const way = golden * (stride + index / cutRooms.length);
        at = walk(at, 0.3 * Math.cos(way), 0.3 * Math.sin(way), walls);
        assert.ok(clearance(at) > BODY_RADIUS - 1e-3, roomKey(at));
        assert.ok(!isWalledIn(at), roomKey(at));
      }
    }
  });
});
