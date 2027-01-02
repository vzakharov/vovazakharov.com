import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import { cellsFrom, isSameCell, type Room } from '../../room';
import { mazeDoored } from '../../wall';
import { sidesOf } from './mount';
import { stationBoardsSeen } from './station-board';

const walls = mazeDoored(maze({ seed: '20261114', maze: 7 }));
/** Two regions either way, with the stations at their corners. */
const ACROSS = 144;
const near: Room[] = cellsFrom({ x: 262_340n, y: 262_180n }, ACROSS).map(
  (cell) => ({ n: METRO_FLOOR, ...cell }),
);
const view = { near, below: [], above: [], overhead: null, topmost: null };
const nobodys = (): boolean => false;
const boards = stationBoardsSeen(walls, view, () => null, nobodys);

describe('the boards of the stations', () => {
  it('hang only in a station, on a wall with no door in it, and say that station', () => {
    assert.ok(boards.length > 0);
    for (const { room, mount, station } of boards) {
      assert.equal(walls.stationOf(room), station);
      const { u, v } = mount.facing;
      const side = sidesOf(walls, room).find(
        ({ step: [dx, dy] }) => dx === -u && dy === -v,
      );
      assert.equal(side?.is, 'wall');
    }
  });

  it('tell the name and the way in every station', () => {
    const wholly = new Set(
      near.flatMap((room) => walls.stationOf(room)?.name ?? []),
    );
    for (const name of wholly) {
      const said = new Set(
        boards
          .filter(({ station }) => station.name === name)
          .map(({ says }) => says),
      );
      const rooms = near.filter((room) => walls.stationOf(room)?.name === name);
      // One that is mostly past what is looked at may have its boards there.
      if (rooms.length < 60) continue;
      assert.deepEqual([...said].toSorted(), ['map', 'name'], name);
    }
  });

  it('leave the wall of a landing to its poster', () => {
    const [first] = boards;
    assert.ok(first);
    const { n, x, y } = first.room;
    const holed = stationBoardsSeen(
      walls,
      view,
      (room) =>
        room.n === n - 1 && room.x === x / 2n && room.y === y / 2n
          ? { qx: x % 2n === 0n ? 0 : 1, qy: y % 2n === 0n ? 0 : 1 }
          : null,
      nobodys,
    );
    assert.ok(holed.every(({ room }) => room.x !== x || room.y !== y));
    assert.ok(holed.length < boards.length);
  });

  it('leave the walls of a room somebody had bought to its sign', () => {
    const [first] = boards;
    assert.ok(first);
    const isBought = (room: Room): boolean => isSameCell(room, first.room);
    assert.deepEqual(
      stationBoardsSeen(walls, view, () => null, isBought),
      boards.filter(({ room }) => !isBought(room)),
    );
  });
});
