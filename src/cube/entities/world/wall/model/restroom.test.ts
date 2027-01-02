import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sold } from '@/cube/shared/backend-protocol';
import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { DEEPEST_FLOOR, PORTALS } from '../../floor';
import { maze, type RolledMaze } from '../../maze';
import { roomsOn } from '../../maze/index.test-only';
import { endsOf, lotSign } from '../../place';
import { parent, roomKey, stepped, STEPS } from '../../room';
import { mazeDoored, wallsAround } from './doorway';
import { holesOf } from './hole';
import { planted } from './planted';
import {
  isRestroomDoor,
  type Restroom,
  restroomIn,
  restroomsFrom,
  restroomSomewhere,
} from './restroom';
import { opens } from './walls';

const SEEDS = [planted.seed, '1', '8675309', '42'];

/** Every restroom of a floor shallow enough to walk. */
const restroomsOn = (rolled: RolledMaze, n: number): Restroom[] =>
  roomsOn(n).flatMap((room) => restroomIn(rolled, room) ?? []);

/** The floors walked room by room: the first ones, and one with hundreds of restrooms. */
const SHALLOW = [1, 2, 3, 4, 5, 6, 7, 8];
const WALKED = 10;

for (const seed of SEEDS) {
  const rolled = maze({ seed, maze: 0 });
  const walls = mazeDoored(rolled);
  const shallow = SHALLOW.flatMap((n) => restroomsOn(rolled, n));
  const walked = [...shallow, ...restroomsOn(rolled, WALKED)];

  describe(`restrooms of seed ${seed.slice(0, 8)}`, () => {
    it('come a little oftener than portals', () => {
      const rooms = Number(roomsAcross(WALKED)) ** 2;
      const share = restroomsOn(rolled, WALKED).length / rooms;
      const oftener = share * Number(PORTALS.roomsPerPortal);
      assert.ok(oftener > 0.9 && oftener < 1.3, String(oftener));
    });

    it('are too few for the smallest floors to have many', () => {
      const small = shallow.filter(({ room }) => room.n < 5);
      assert.ok(small.length <= 2, String(small.length));
    });

    it('are shut on all four sides, one of them holding their door', () => {
      for (const { room, door } of walked) {
        assert.ok(STEPS.every((step) => !opens(walls, room, step)));
        const doors = wallsAround(room).filter((wall) => walls.isDoor(wall));
        assert.equal(doors.length, 1, roomKey(room));
        assert.partialDeepStrictEqual(doors[0], door);
        assert.ok(isRestroomDoor(rolled, door));
      }
    });

    it('are never the room a body is sent to by its floor’s number', () => {
      for (let n = 1; n <= DEEPEST_FLOOR; n += 1) {
        assert.equal(restroomIn(rolled, { n, x: 0n, y: 0n }), null);
      }
    });

    it('are for nobody to buy, nor is the room their door gives onto', () => {
      const lots = { sold: new Map(), viewer: null };
      for (const { room } of shallow) {
        const doors = wallsAround(room);
        const beyond = STEPS.flatMap((step, side) => {
          const wall = doors[side];
          return wall !== undefined && walls.isDoor(wall)
            ? [stepped(room, step)]
            : [];
        });
        for (const shut of [room, ...beyond]) {
          assert.equal(
            lotSign(walls, lots, shut, () => false),
            null,
          );
        }
      }
    });

    it('stay sold where they were sold before', () => {
      const [restroom] = shallow;
      assert.ok(restroom);
      const { room } = restroom;
      const sold: Sold = new Map([[roomKey(room), { seq: 1, owner: 'a' }]]);
      const sign = lotSign(walls, { sold, viewer: 'a' }, room, () => false);
      assert.equal(sign?.kind, 'yours');
    });
  });
}

describe('the floors', () => {
  const rolled = maze(planted);

  it('from the seventh down have them near anywhere, however deep, found in no time', () => {
    // Nearly all of it goes on laying the regions the strip is in, which the
    // game leaves to a worker. The metro's lines there are laid beforehand.
    for (let n = 7; n <= DEEPEST_FLOOR; n += 1) {
      const middle = roomsAcross(n) / 3n;
      const from = { n, x: middle, y: middle };
      rolled.groundOf(from);
      const start = performance.now();
      const found = restroomsFrom(rolled, from, 1);
      const ms = performance.now() - start;
      assert.equal(found.length, 1, `floor ${n}`);
      assert.ok(ms < 1000, `floor ${n}: ${ms} ms`);
    }
  });

  it('have one near anywhere a roll falls, and none where the floor ends first', () => {
    const FARTHEST = 2n ** 64n - 1n;
    for (const n of [7, 20, 40, DEEPEST_FLOOR]) {
      const wide = roomsAcross(n);
      for (const eighth of [1n, 3n, 6n]) {
        const across = eighth * 2n ** 61n;
        const down = 2n ** 63n;
        const found = restroomSomewhere(rolled, n, { across, down });
        assert.ok(found, `floor ${n}`);
        const { x, y } = found.room;
        assert.ok(x - (wide * eighth) / 8n < 64n && y >= wide / 2n);
        assert.ok(y - wide / 2n < 200n, `floor ${n}: ${y - wide / 2n} south`);
      }
      const corner = { across: FARTHEST, down: FARTHEST };
      assert.equal(restroomSomewhere(rolled, n, corner), null);
    }
  });

  it('stand none over a hole or under one, where one would be met', async () => {
    const rooms = SHALLOW.flatMap((n) => restroomsOn(rolled, n)).map(
      ({ room }) => room,
    );
    const isEnd = endsOf(
      await holesOf(planted, [...rooms, ...rooms.map((room) => parent(room))]),
    );
    for (const room of rooms) assert.ok(!isEnd(room), roomKey(room));
  });
});
