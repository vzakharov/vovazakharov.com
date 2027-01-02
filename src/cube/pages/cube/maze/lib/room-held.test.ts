import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type HoleOf,
  holesOf,
  maze,
  planted,
  restroomsFrom,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import { heldRooms, roomHeldIn, tellHeld } from './room-held';
import { plantedWelcome } from './welcome';

const roomOf = (x: bigint, y: bigint): Room => ({ n: 7, x, y });

/** A corner of a floor, and the restrooms nearest to it. */
const rooms = [
  ...Array.from({ length: 24 }, (_, at) =>
    roomOf(BigInt(at % 6), BigInt(Math.floor(at / 6))),
  ),
  ...restroomsFrom(maze(planted), roomOf(0n, 0n), 3).map(({ room }) => room),
];

/** Fails the test of whoever asks: a room kept is not worked out again. */
const unasked: HoleOf = () => {
  throw new Error('a room kept was worked out again');
};

describe('roomHeldIn', () => {
  it('says the same of a room told by another thread as of one worked out here', async () => {
    const [holeOf, welcome] = [
      await holesOf(planted, rooms),
      await plantedWelcome(),
    ];
    for (const room of rooms) {
      const held = roomHeldIn(room, holeOf, welcome);
      assert.equal(roomKey(held.setting.room), roomKey(room));
      const told = structuredClone(held);
      assert.deepEqual(told, held);
      tellHeld(told);
      assert.equal(roomHeldIn(room, unasked, welcome), told);
    }
  });

  it('forgets the longest unasked for first, and only once many are kept', async () => {
    const [room = roomOf(0n, 0n)] = rooms;
    const welcome = await plantedWelcome();
    const held = roomHeldIn(room, await holesOf(planted, [room]), welcome);
    const elsewhere = (at: number) => ({
      ...held,
      setting: { ...held.setting, room: { n: 40, x: BigInt(at), y: 0n } },
    });
    for (let at = 0; at < 400; at += 1) tellHeld(elsewhere(at));
    assert.ok(heldRooms().includes(roomKey(room)));
    for (let at = 400; at < 1000; at += 1) tellHeld(elsewhere(at));
    const kept = heldRooms();
    assert.ok(!kept.includes(roomKey(room)));
    assert.ok(kept.includes('40/999/0') && !kept.includes('40/0/0'));
    assert.ok(kept.length <= 512);
  });
});
