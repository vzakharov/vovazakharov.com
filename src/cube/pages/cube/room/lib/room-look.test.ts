import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomFlags, themeOf } from '@/cube/entities/theme';
import {
  type Lots,
  maze,
  mazeDoored,
  restroomsOf,
  type Room,
  roomAt,
  traits,
} from '@/cube/entities/world';

import { cellOf, roomLooks } from './room-look';

const SEED = '8675309';
const walls = mazeDoored(maze({ seed: SEED, maze: 0 }));
const rolled = traits(SEED);

describe('cellOf', () => {
  it('keeps the low six bits of the column, and of the row a byte up', () => {
    assert.equal(cellOf({ n: 9, x: 5n, y: 3n }), 5 | (3 << 8));
    assert.equal(cellOf({ n: 60, x: (1n << 40n) + 65n, y: 64n }), 1);
  });
});

describe('roomLooks', () => {
  const eye: Room = { n: 4, x: 2n, y: 5n };
  const nobodys: Lots = { sold: new Map(), viewer: null };
  const lots: Lots = {
    sold: new Map(
      [
        ['anna', '4/2/5'],
        ['anna', '4/3/5'],
        ['anna', '4/2/6'],
        ['boris', '4/3/6'],
        ['boris', '4/4/6'],
      ].map(([owner = '', key = ''], seq) => [key, { owner, seq }]),
    ),
    viewer: 'anna',
  };
  const lookOf = roomLooks(eye, walls, rolled, lots);

  it('stands a room where the eye’s frame has it', () => {
    assert.deepEqual(lookOf(eye).origin, [0, 0, 0]);
    assert.equal(lookOf(eye).roomSide, 1);
    const east = lookOf({ n: 4, x: 3n, y: 5n });
    assert.deepEqual(east.origin, [1, 0, 0]);
    const below = lookOf({ n: 5, x: 5n, y: 10n });
    assert.deepEqual(below.origin, [0.5, -0.25, 0]);
    assert.equal(below.roomSide, 0.5);
  });

  it('gives a room its own word, the same on every asking', () => {
    assert.equal(lookOf(eye).seed, rolled.room.at(eye).grain);
    assert.equal(lookOf(eye), lookOf({ ...eye }));
    assert.notEqual(lookOf(eye).seed, lookOf({ n: 4, x: 3n, y: 5n }).seed);
  });

  it('has which rooms around it are its buyer’s, and whether they are the viewer’s, over where it stands', () => {
    assert.equal(lookOf(eye).cell, 0b1_0000_0011_0011_0000_0101_0000_0010);
    const boughtBits = (key: string) => lookOf(roomAt(key)).cell >> 16;
    assert.equal(boughtBits('4/3/5'), 0b1_0010_0100_0100);
    assert.equal(boughtBits('4/3/6'), 0b0_0000_0001_0001);
    assert.equal(boughtBits('4/4/5'), 0);
  });

  it('lights the one room of a floor none of whose lamps fail', () => {
    assert.equal(themeOf(1).dark, 0);
    const whole = roomLooks({ n: 1, x: 0n, y: 0n }, walls, rolled, nobodys);
    assert.equal(
      whole({ n: 1, x: 0n, y: 0n }).flags,
      roomFlags({
        isLit: (east, south) => east === 0 && south === 0,
        scheme: null,
      }),
    );
  });

  it('lights every restroom, on the floor where most rooms’ lamps fail', () => {
    const n = 26;
    const restrooms = restroomsOf(maze({ seed: SEED, maze: 0 }), n, 40).map(
      ({ room }) => room,
    );
    assert.ok(
      restrooms.some((room) => rolled.room.at(room).lamp < themeOf(n).dark),
    );
    for (const room of restrooms) {
      const flags = roomLooks(room, walls, rolled, nobodys)(room).flags;
      const lit = roomFlags({
        isLit: (east, south) => east === 0 && south === 0,
        scheme: 0,
      });
      assert.equal(flags & lit, lit);
    }
  });
});
