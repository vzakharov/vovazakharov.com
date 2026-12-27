import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sold } from '@/cube/shared/backend-protocol';
import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { mazeDoored, wallsAround } from './doorway';
import { holesOf } from './hole';
import { type Edge, EDGES, maze, type RolledMaze } from './maze';
import { planted } from './planted';
import { PORTALS } from './portal-counts';
import {
  isRestroomDoor,
  type Restroom,
  RESTROOM_FLOORS,
  restroomBy,
  restroomIn,
} from './restroom';
import { type Room, roomKey, stepped, STEPS } from './room';
import { opens, parent } from './rooms';
import { endsOf, lotSign } from './sale';
import { eastKind, openingsOf, southKind } from './wall-kinds';

const SEEDS = [planted.seed, '1', '8675309', '42'];

/** Every room of floor `n`, row by row. */
function* roomsOn(n: number): Generator<Room> {
  const side = roomsAcross(n);
  for (let y = 0n; y < side; y += 1n) {
    for (let x = 0n; x < side; x += 1n) yield { n, x, y };
  }
}

/** Every restroom of a floor shallow enough to walk. */
const restroomsOn = (rolled: RolledMaze, n: number): Restroom[] =>
  [...roomsOn(n)].flatMap((room) => restroomIn(rolled, room) ?? []);

/** Floors with restrooms walked room by room, and one deep enough to have hundreds. */
const SHALLOW = [3, 4];
const WALKED = 10;

for (const seed of SEEDS) {
  const rolled = maze(seed);
  const walls = mazeDoored(rolled);

  describe(`restrooms of seed ${seed.slice(0, 8)}`, () => {
    it('are one to a floor narrower than a block', () => {
      for (const n of SHALLOW) assert.equal(restroomsOn(rolled, n).length, 1);
    });

    it('come about as often as portals', () => {
      const rooms = roomsAcross(WALKED) ** 2n;
      const count = BigInt(restroomsOn(rolled, WALKED).length);
      const portals = rooms / PORTALS.roomsPerPortal;
      assert.ok(count * 10n > portals * 8n, `${count} to ${portals} portals`);
      assert.ok(count * 10n < portals * 12n, `${count} to ${portals} portals`);
    });

    it('are shut on all four sides, one of them holding their door', () => {
      for (const n of [...SHALLOW, WALKED]) {
        for (const { room, door } of restroomsOn(rolled, n)) {
          assert.ok(STEPS.every((step) => !opens(walls, room, step)));
          const doors = wallsAround(room).filter((wall) => walls.isDoor(wall));
          assert.equal(doors.length, 1, roomKey(room));
          assert.partialDeepStrictEqual(doors[0], door);
          assert.ok(isRestroomDoor(rolled, door));
        }
      }
    });

    it('are never the room a body is sent to by its floor’s number', () => {
      for (const n of [...SHALLOW, WALKED]) {
        assert.equal(restroomIn(rolled, { n, x: 0n, y: 0n }), null);
      }
    });

    it('are for nobody to buy, nor is the room their door gives onto', () => {
      const lots = { sold: new Map(), viewer: null };
      for (const n of SHALLOW) {
        for (const { room } of restroomsOn(rolled, n)) {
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
      }
    });

    it('stay sold where they were sold before', () => {
      const [restroom] = restroomsOn(rolled, 3);
      assert.ok(restroom);
      const { room } = restroom;
      const mount = {
        at: { u: 0, v: 0.5 },
        facing: { u: 1, v: 0 },
        onPost: false,
      };
      const sold: Sold = new Map([[roomKey(room), { mount, owner: 'a' }]]);
      const sign = lotSign(walls, { sold, viewer: 'a' }, room, () => false);
      assert.equal(sign?.kind, 'yours');
    });

    it('have their doors among the openings of their partitions', () => {
      for (const n of SHALLOW) {
        const cut = new Set<string>();
        for (let level = 1; level < n; level += 1) {
          const across = 1n << BigInt(n - 1 - level);
          for (let i = 0n; i < across * across; i += 1n) {
            const block = { n, level, x: i % across, y: i / across };
            for (const arm of EDGES satisfies readonly Edge[]) {
              for (const { across: way, x, y, kind } of openingsOf(rolled, {
                ...block,
                arm,
              })) {
                const asked = way === 'east' ? eastKind : southKind;
                assert.equal(asked(rolled, n, x, y), kind);
                if (kind === 'door') cut.add(`${way} ${x} ${y}`);
              }
            }
          }
        }
        for (const { door } of restroomsOn(rolled, n)) {
          const way = door.isEast ? 'east' : 'south';
          assert.ok(cut.has(`${way} ${door.x} ${door.y}`));
        }
      }
    });
  });
}

describe('the floors', () => {
  const rolled = maze(planted.seed);

  it('without restrooms have none', () => {
    for (const n of [1, 2, 5, 6, 13]) {
      assert.ok(!RESTROOM_FLOORS.has(n));
      assert.equal(restroomBy(rolled, { n, x: 0n, y: 0n }), null);
    }
  });

  it('each have one near anywhere, however deep, found in no time', () => {
    for (const n of RESTROOM_FLOORS) {
      const side = roomsAcross(n);
      const start = performance.now();
      for (const part of [0n, 1n, 2n, 3n, 4n]) {
        const room = { n, x: (side * part) / 5n, y: (side * part) / 5n };
        assert.ok(restroomBy(rolled, room), roomKey(room));
      }
      const ms = (performance.now() - start) / 5;
      assert.ok(ms < 60, `floor ${n}: ${ms} ms a block`);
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
