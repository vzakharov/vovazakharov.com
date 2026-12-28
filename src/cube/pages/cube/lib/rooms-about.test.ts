import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  opens,
  type Room,
  roomBeyond,
  roomKey,
  sight,
  stepped,
  STEPS,
  under,
  type Walls,
  wallsAround,
  withOpen,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { FAR } from './camera';
import { poseIn } from './eye-room';
import { roomsNext } from './rooms-about';

const rooms: Room[] = Array.from({ length: 64 }, (_, at) => ({
  n: 6,
  x: BigInt(at % 8),
  y: BigInt(Math.floor(at / 8)),
}));

const inSight = (seat: Room, walls: Walls = plantedWalls): string[] =>
  sight(poseIn(seat), FAR, walls).near.map((room) => roomKey(room));

describe('roomsNext', () => {
  it('is each room past an open side or a door, and no other of the floor', () => {
    for (const room of rooms) {
      const next = new Set(
        roomsNext(plantedWalls, room, null).map((to) => roomKey(to)),
      );
      const ways = wallsAround(room).filter(
        (wall, side) =>
          plantedWalls.isDoor(wall) ||
          opens(plantedWalls, room, STEPS[side] ?? STEPS[0]),
      );
      assert.deepEqual(
        [...next].toSorted(),
        ways.map((wall) => roomKey(roomBeyond(wall))).toSorted(),
      );
    }
  });

  it('is the room under the hole too', () => {
    const [room = { n: 6, x: 0n, y: 0n }] = rooms;
    const hole = { qx: 1, qy: 0 } as const;
    const last = roomsNext(plantedWalls, room, hole).at(-1);
    assert.deepEqual(last, under(room, hole));
  });

  it('is where all that comes into view with a step or an open door is seen from', () => {
    for (const room of rooms.slice(0, 16)) {
      const ahead = new Set(
        [room, ...roomsNext(plantedWalls, room, null)].flatMap((seat) =>
          inSight(seat),
        ),
      );
      for (const step of STEPS) {
        if (!opens(plantedWalls, room, step)) continue;
        for (const key of inSight(stepped(room, step))) {
          assert.ok(ahead.has(key));
        }
      }
      for (const wall of wallsAround(room)) {
        if (!plantedWalls.isDoor(wall)) continue;
        const ajar = { ...wall, angle: Math.PI / 2 };
        const walls = withOpen(plantedWalls, ajar);
        for (const key of inSight(room, walls)) assert.ok(ahead.has(key));
      }
    }
  });
});
