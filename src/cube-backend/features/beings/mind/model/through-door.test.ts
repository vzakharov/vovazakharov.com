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
import { throughDoor } from './through-door';

const senses = sensed(() => null, 13);
const NOW = Date.UTC(2026, 11, 23, 12);
const FRAME = 100;

/** Seconds from setting out to the minute the door leads on. */
const WAIT = 50;

const HOME: Room = { n: 10, x: 200n, y: 300n };

const [WALL] = portalsNear(senses.rolled, HOME, 40);

/** The room `door` is gone through from. */
function doorway() {
  assert.ok(WALL);
  const door: Facing = { ...WALL, toward: 1 };
  return { door, before: roomBefore(door) };
}

/** Every tenth of a second of the way to a door that opens in `WAIT`, of one that goes at `pace` and first by `heading`. */
function waited(heading: number, pace: number) {
  const { door, before } = doorway();
  const { course } = throughDoor(
    {
      senses,
      others: [],
      mayCross: true,
      isOwn: () => false,
      at: {
        room: roomKey({ ...before, x: before.x + 2n }),
        u: 0.5,
        v: 0.5,
        eyeAbove: 0.32,
        scale: 1,
        yaw: 0,
      },
      sets: NOW,
      sidesPerSecond: pace,
      berth: 0.5,
    },
    { door, opens: NOW + 1000 * WAIT, costs: 0 },
    heading,
  );
  assert.ok(Math.abs(endOf(course) - NOW - 1000 * WAIT) < 1100);
  return Array.from({ length: (1000 * WAIT) / FRAME }, (_, frame) =>
    sampled(course, NOW + frame * FRAME),
  );
}

const HEADINGS = [0, 1, 2, 4];

describe('one early at a door', () => {
  it('goes about the rooms around, never long at a stand', () => {
    for (const pace of [PACE.lit, PACE.hunting]) {
      for (const heading of HEADINGS) {
        const way = waited(heading, pace);
        const steps = way
          .slice(1)
          .map((at, index) => distance(at, way[index] ?? at));
        let stood = 0;
        for (const step of steps) {
          stood = step < 0.001 ? stood + FRAME : 0;
          assert.ok(stood < 5000, `stands ${stood} ms`);
        }
        assert.ok(Math.max(...steps) < (pace * FRAME) / 1000 + 0.01);
        const rooms = new Set(way.map(({ room }) => room));
        assert.ok(rooms.size >= 6, `${rooms.size} rooms`);
      }
    }
  });

  it('does not keep to the door it waits for', () => {
    const { before } = doorway();
    const shares = HEADINGS.map((heading) => {
      const way = waited(heading, PACE.lit);
      const by = way.filter(({ room }) => room === roomKey(before));
      return by.length / way.length;
    });
    const share = shares.reduce((sum, part) => sum + part, 0) / shares.length;
    assert.ok(share < 0.15, `by the door ${share} of the time`);
  });
});
