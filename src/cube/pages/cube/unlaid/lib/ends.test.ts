import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { opens, type Room, roomKey, stepped } from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { openEnds } from './ends';

const SEAT: Room = { n: 20, x: 264_216n, y: 261_285n };

/** The rooms up to `far` off `SEAT` either way. */
const about = (far: number): Map<string, Room> => {
  const side = Array.from({ length: 2 * far + 1 }, (_, at) => BigInt(at - far));
  const rooms = side.flatMap((dx) =>
    side.map((dy): Room => ({ n: 20, x: SEAT.x + dx, y: SEAT.y + dy })),
  );
  return new Map(rooms.map((room) => [roomKey(room), room]));
};

describe('where the rooms drawn end', () => {
  it('is at every way on to one that is not among them, and at no other side', () => {
    const rooms = about(3);
    const ends = openEnds(plantedWalls, [SEAT], [...rooms.values()], rooms);
    assert.ok(ends.length > 3);
    for (const { room, step } of ends) {
      assert.ok(opens(plantedWalls, room, step));
      assert.ok(rooms.has(roomKey(room)));
      assert.ok(!rooms.has(roomKey(stepped(room, step))));
    }
  });

  it('is left to the dark as far off as an eye sees', () => {
    const rooms = about(23);
    const near = [...rooms.values()];
    assert.deepEqual(openEnds(plantedWalls, [SEAT], near, rooms), []);
  });
});
