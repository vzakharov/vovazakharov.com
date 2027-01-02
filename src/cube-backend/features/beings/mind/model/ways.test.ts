import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type RolledMaze, type Room, roomKey } from '@/cube/entities/world';

import { PACE, sensed } from '../../course';
import { type Going, roamOn, ROOM_MIDDLE } from './ways';

const senses = sensed(() => null, 13);

/** The most rooms one run of a being that roams takes. */
const RUN = 30;

/** Rooms about the tunnels of the metro's floor, where most ways are cut off or long. */
const PENT_IN: readonly Room[] = [
  { n: 20, x: 264_268n, y: 261_298n },
  { n: 20, x: 264_367n, y: 261_422n },
  { n: 20, x: 264_217n, y: 261_439n },
  { n: 20, x: 264_318n, y: 261_407n },
];

/** One in `room` of `rolled`, about to roam. */
const goingIn = (rolled: RolledMaze, room: Room): Going => ({
  senses: { ...senses, rolled },
  others: [],
  mayCross: true,
  isOwn: () => false,
  at: {
    room: roomKey(room),
    ...ROOM_MIDDLE,
    eyeAbove: 0.32,
    scale: 1,
    yaw: 0,
  },
  sets: Date.UTC(2026, 11, 23, 12),
  sidesPerSecond: PACE.hunting,
  berth: 0.5,
});

describe('one that roams', () => {
  it('looks no farther for a way than it would walk', () => {
    for (const room of PENT_IN) {
      for (const heading of [0, 2, 4]) {
        let [asked, farthest] = [0, 0];
        const rolled: RolledMaze = {
          ...senses.rolled,
          // What is kept of a maze is kept by its number: nothing is, of this one.
          number: `${roomKey(room)} by ${heading}`,
          cutKind: (n, wall) => {
            const [east, south] = [wall.x - room.x, wall.y - room.y];
            const off = Math.abs(Number(east)) + Math.abs(Number(south));
            asked += 1;
            farthest = Math.max(farthest, off);
            return senses.rolled.cutKind(n, wall);
          },
        };
        roamOn(goingIn(rolled, room), heading);
        assert.ok(asked > 0);
        assert.ok(farthest <= RUN + 1, `a wall ${farthest} rooms off`);
      }
    }
  });
});
