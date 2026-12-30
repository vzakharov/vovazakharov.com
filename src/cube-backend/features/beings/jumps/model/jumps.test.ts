import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  maze,
  planted,
  type Room,
  roomBeyond,
  roomsTo,
} from '@/cube/entities/world';

import { REVENANTS_DOOR } from '../../course';
import { jumpsAhead } from './hopes';
import { doorNear } from './jumps';

const SHOWERS = 13;

const rolled = maze(planted);

/** Rooms strewn over floor `n`. */
const strewn = (n: number, count: number): Room[] =>
  Array.from({ length: count }, (_, at) => {
    const across = 1n << BigInt(n - 1);
    const place = (prime: bigint) => (BigInt(at + 1) * prime ** 8n) % across;
    return { n, x: place(7919n), y: place(6271n) };
  });

describe('jumpsAhead', () => {
  it('has a floor a multiple of seven off nearer than its neighbours', () => {
    assert.equal(jumpsAhead(SHOWERS, SHOWERS), 0);
    assert.ok(jumpsAhead(20, SHOWERS) < jumpsAhead(19, SHOWERS));
    assert.ok(jumpsAhead(20, SHOWERS) < jumpsAhead(21, SHOWERS));
  });
});

describe('doorNear', () => {
  it('finds a door a fair walk from any room', () => {
    const { least, honest } = REVENANTS_DOOR;
    for (const n of [12, 45, 60]) {
      for (const room of strewn(n, 6)) {
        const door = doorNear(rolled, room, least, honest);
        assert.ok(door !== null);
        const rooms = roomsTo(rolled, roomBeyond(door), room, honest);
        assert.ok(rooms >= least && rooms <= honest);
      }
    }
  });
});
