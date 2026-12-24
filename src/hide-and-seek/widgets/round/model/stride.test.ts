import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Facing,
  farSideOf,
  maze,
  planted,
  portalsOf,
  type Posed,
  roomBeyond,
  roomKey,
} from '@/cube/entities/world';

import { standsIn } from '@/cube-backend/features/simulated-player';

import { type Steer, strode } from './stride';

/** A moment to begin at. */
const BEGINS = Date.UTC(2026, 11, 23);

const portals = portalsOf(maze(planted.seed), 8).map(({ wall }) => wall);

/** One who stands in the room before `door`, and walks at it for five seconds. */
function walkedAt(door: Facing): Posed {
  const { toward, isEast } = door;
  const before = roomBeyond({ ...door, toward: toward === 1 ? -1 : 1 });
  const { u, v, eyeAbove, scale } = standsIn(before);
  const pose = { ...before, u, v, eyeAbove, scale, yaw: 0, elevation: 0 };
  const steer: Steer = {
    east: isEast ? toward : 0,
    south: isEast ? 0 : toward,
    isRunning: false,
    looks: null,
  };
  let body: Parameters<typeof strode>[0] = { pose, door: null };
  for (let tick = 0; tick < 300; tick += 1) {
    body = strode(body, steer, 1 / 60, BEGINS);
    if (roomKey(body.pose) !== roomKey(before)) break;
  }
  return body;
}

describe('strode', () => {
  it('comes out of an open portal where it leads that minute, from either side', () => {
    let went = 0;
    for (const wall of portals)
      for (const toward of [1, -1] as const) {
        const door = { ...wall, toward };
        const far = farSideOf(door, BEGINS);
        if (far === null) continue;
        went += 1;
        const { pose } = walkedAt(door);
        assert.equal(roomKey(pose), roomKey(roomBeyond(far)));
      }
    assert.ok(went > 0);
  });

  it('goes through a portal shut that minute into the room behind it', () => {
    const doors = portals.map((wall) => ({ ...wall, toward: 1 }) as const);
    const shut = doors.filter((door) => farSideOf(door, BEGINS) === null);
    assert.ok(shut.length > 0);
    for (const door of shut)
      assert.equal(roomKey(walkedAt(door).pose), roomKey(roomBeyond(door)));
  });
});
