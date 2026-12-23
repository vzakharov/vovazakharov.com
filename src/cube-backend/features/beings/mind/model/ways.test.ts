import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Facing,
  portalsNear,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import {
  distance,
  endOf,
  PACE,
  roomBefore,
  sampled,
  sensed,
} from '../../course';
import { throughDoor } from './ways';

const senses = await sensed(() => null, 13);
const NOW = Date.UTC(2026, 11, 23, 12);
const FRAME = 100;

/** Seconds from setting out to the minute the door leads on. */
const WAIT = 50;

const HOME: Room = { n: 10, x: 200n, y: 300n };

const [WALL] = portalsNear(senses.rolled, HOME, 40);

/** Every tenth of a second of the way to a door that opens in `WAIT`, of one who `flees` so. */
function waited(flees: number | null) {
  assert.ok(WALL);
  const door: Facing = { ...WALL, toward: 1 };
  const from = roomBefore(door);
  const { course } = throughDoor(
    {
      senses,
      at: {
        room: roomKey({ ...from, x: from.x + 2n }),
        u: 0.5,
        v: 0.5,
        eyeAbove: 0.32,
        scale: 1,
        yaw: 0,
      },
      sets: NOW,
      sidesPerSecond: PACE.lit,
      berth: 0.5,
    },
    { door, opens: NOW + 1000 * WAIT, costs: 0 },
    flees,
  );
  assert.ok(Math.abs(endOf(course) - NOW - 1000 * WAIT) < 1100);
  return Array.from({ length: (1000 * WAIT) / FRAME }, (_, frame) =>
    sampled(course, NOW + frame * FRAME),
  );
}

describe('one early at a door', () => {
  it('runs about the rooms around where it cannot stand still, and is back for its minute', () => {
    for (const heading of [0, 1, 2, 4]) {
      const way = waited(heading);
      const steps = way
        .slice(1)
        .map((at, index) => distance(at, way[index] ?? at));
      let stood = 0;
      for (const step of steps) {
        stood = step < 0.001 ? stood + FRAME : 0;
        assert.ok(stood < 4000, `stands ${stood} ms`);
      }
      assert.ok(Math.max(...steps) < (PACE.lit * FRAME) / 1000 + 0.01);
      const rooms = new Set(way.slice(way.length / 2).map(({ room }) => room));
      assert.ok(rooms.size >= 4, `${rooms.size} rooms`);
    }
  });

  it('else stands before it', () => {
    const [last] = waited(null).slice(-30);
    const [before] = waited(null).slice(-60);
    assert.ok(last && before);
    assert.ok(distance(last, before) < 1e-9);
  });
});
