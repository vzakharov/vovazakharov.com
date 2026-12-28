import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type GridSquare,
  opens,
  type Room,
  roomBeyond,
  roomKey,
  sight,
  squareKey,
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
import { roomsNext, squaresAbout } from './rooms-about';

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

const nowhere = (): GridSquare[] => [];

const keysAbout = (...asked: Parameters<typeof squaresAbout>) =>
  squaresAbout(...asked).map((square) => squareKey(square));

describe('squaresAbout', () => {
  it('is the square of a room, then the eight round it', () => {
    const [own, ...round] = keysAbout([{ n: 9, x: 40n, y: 90n }], nowhere);
    assert.equal(own, '9/2/5');
    assert.deepEqual(
      round.toSorted(),
      ['1/4', '1/5', '1/6', '2/4', '2/6', '3/4', '3/5', '3/6'].map(
        (at) => `9/${at}`,
      ),
    );
  });

  it('names none past the edge of a floor', () => {
    assert.deepEqual(keysAbout([{ n: 3, x: 2n, y: 1n }], nowhere), ['3/0/0']);
    assert.deepEqual(
      keysAbout([{ n: 6, x: 31n, y: 31n }], nowhere).toSorted(),
      ['6/0/0', '6/0/1', '6/1/0', '6/1/1'],
    );
  });

  it('names each once, those rooms are in before any other', () => {
    const walked = [
      { n: 9, x: 40n, y: 90n },
      { n: 9, x: 41n, y: 90n },
      { n: 9, x: 48n, y: 90n },
    ];
    const keys = keysAbout(walked, nowhere);
    assert.deepEqual(keys.slice(0, 2), ['9/2/5', '9/3/5']);
    assert.equal(keys.length, 12);
    assert.equal(new Set(keys).size, 12);
  });

  it('ends on what the portals of the rooms’ own squares lead to, and round it', () => {
    const far = { n: 6, at: { x: 0n, y: 0n } };
    const asked: string[] = [];
    const keys = keysAbout([{ n: 9, x: 40n, y: 90n }], (square) => {
      asked.push(squareKey(square));
      return [far];
    });
    assert.deepEqual(asked, ['9/2/5']);
    assert.deepEqual(keys.slice(9), ['6/0/0', '6/1/0', '6/0/1', '6/1/1']);
  });
});
