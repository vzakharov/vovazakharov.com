import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEEPEST_FLOOR, type Room, squareWalls } from '@/cube/entities/world';

import { slotOf } from './slot';

const SETTING = {
  ...squareWalls([false, false, false, false]),
  doors: [false, false, false, false],
  hole: null,
  grain: 5,
  plenty: 1,
  isRestroom: false,
  isByTrack: false,
  dress: 1,
} as const;

const at = (room: Room, nth = 0) => slotOf({ ...SETTING, room }, nth);

/** The rooms of floor `n` from `(from, from)` on, `across` by `across` of them. */
const roomsOf = (n: number, across: number, from = 0n): Room[] =>
  Array.from({ length: across * across }, (_, nth) => ({
    n,
    x: from + BigInt(nth % across),
    y: from + BigInt(Math.floor(nth / across)),
  }));

const mirrored = ({ n, x, y }: Room): Room => ({ n, x: y, y: x });

const isTwin = (room: Room, nth = 0): boolean =>
  room.x !== room.y && at(room, nth).number === at(mirrored(room), nth).number;

describe('slotOf', () => {
  it('goes by the place alone', () => {
    const room = { n: 10, x: 48n, y: 403n };
    assert.deepEqual(at(room), at(room));
    assert.deepEqual(at(room), slotOf({ ...SETTING, room, grain: 6 }, 0));
  });

  it('numbers no two machines alike but twins', () => {
    const last = 2n ** BigInt(DEEPEST_FLOOR - 1) - 40n;
    for (const rooms of [
      [...roomsOf(5, 16), ...roomsOf(6, 32)],
      roomsOf(DEEPEST_FLOOR, 40, last),
    ]) {
      const numbers = new Map<string, Room>();
      for (const room of rooms) {
        for (const nth of [0, 1, 4]) {
          const { number } = at(room, nth);
          assert.match(number, /^[1-9]\d*$/u);
          const other = numbers.get(number);
          if (other) assert.deepEqual(other, mirrored(room));
          numbers.set(number, room);
        }
      }
    }
  });

  it('stands a twin across the floor’s diagonal, one machine in 24, and as strange', () => {
    const rooms = roomsOf(10, 64);
    const twins = rooms.filter((room) => isTwin(room));
    const share = twins.length / rooms.length;
    assert.ok(share > 1 / 32 && share < 1 / 18, String(share));
    for (const room of twins) assert.deepEqual(at(room), at(mirrored(room)));
  });

  it('is stranger the deeper it is, from 0 to 1', () => {
    const means = [6, 20, 40, 66].map((n) => {
      const all = roomsOf(n, 14).map((room) => at(room).strangeness);
      assert.ok(all.every((one) => one >= 0 && one <= 1));
      return all.reduce((sum, one) => sum + one, 0) / all.length;
    });
    assert.deepEqual(
      means,
      means.toSorted((a, b) => a - b),
    );
    assert.ok((means[0] ?? 1) < 0.3 && (means[3] ?? 0) > 0.75);
  });

  it('runs the whole scale on an arcade’s floor, nearer the known where bodies arrive', () => {
    const far = roomsOf(10, 14, 100n).map((room) => at(room).strangeness);
    assert.ok(Math.min(...far) < 0.15 && Math.max(...far) > 0.85);
    const near = roomsOf(10, 2).flatMap((room) =>
      [0, 1, 2, 3].map((nth) => at(room, nth).strangeness),
    );
    assert.ok(Math.max(...near) < 0.45);
  });
});
