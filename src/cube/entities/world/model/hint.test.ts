import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sold } from '@/cube/shared/backend-protocol';
import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { WALL_HALF } from '@/cube/shared/lib/room-shape';

import { mazeDoored } from './doorway';
import { firstPortal, hintFacets, hintsBeside, hintsSeen } from './hint';
import { holesOf } from './hole';
import { isLanding } from './landing';
import { maze } from './maze';
import { type Hung, wallMount } from './mount';
import { planted } from './planted';
import { hasPortals, portalCount, PORTALS } from './portal-counts';
import { portalAt, portalsOf } from './portals';
<<<<<<< HEAD
import { type Room, roomKey } from './room';
import { parent, stepped, STEPS, type View } from './rooms';
import { lotSign } from './sale';
=======
import { type Room, roomKey, stepped, STEPS } from './room';
import { parent, type View } from './rooms';
import { lotSign, type Sold } from './sale';
>>>>>>> origin/main
import type { DoorWall } from './wall-frame';

const rolled = maze('8675309');

const east: DoorWall = { n: 6, x: 3n, y: 5n, isEast: true };
const south: DoorWall = { n: 6, x: 3n, y: 5n, isEast: false };

const viewOf = (near: readonly Room[]): View => ({
  near,
  below: [],
  above: [],
  overhead: null,
  topmost: null,
});

/** The rooms `hints` hang in, by `roomKey`. */
const keysOf = (hints: readonly Hung[]): string[] =>
  hints.map(({ room }) => roomKey(room));

/** The rooms `wall` stands between, as `hintsBeside` orders them. */
const roomsBeside = (wall: DoorWall): Room[] =>
  hintsBeside(wall).map(({ room }) => room);

/** The board's extent along its wall, and how far off the wall's line, in its room's frame. */
function along(hint: Hung, isEast: boolean) {
  const [facet] = hintFacets(hint, { origin: [0, 0, 0], roomSide: 1 });
  assert.ok(facet);
  const [bottomLeft, bottomRight] = facet.corners;
  const axis = isEast ? 2 : 0;
  const ends = [bottomLeft[axis], bottomRight[axis]];
  return {
    from: Math.min(...ends),
    to: Math.max(...ends),
    off: bottomLeft[isEast ? 0 : 2],
  };
}

describe('hintsBeside', () => {
  it('hangs one board in each room the wall stands between', () => {
    assert.deepEqual(keysOf(hintsBeside(east)), [
      roomKey({ n: 6, x: 3n, y: 5n }),
      roomKey({ n: 6, x: 4n, y: 5n }),
    ]);
    assert.deepEqual(keysOf(hintsBeside(south)), [
      roomKey({ n: 6, x: 3n, y: 5n }),
      roomKey({ n: 6, x: 3n, y: 6n }),
    ]);
  });

  for (const [name, wall] of [
    ['east', east],
    ['south', south],
  ] as const) {
    it(`keeps a board on the ${name} wall clear of the doorway, on the wall`, () => {
      for (const hint of hintsBeside(wall)) {
        const { from, to } = along(hint, wall.isEast);
        assert.ok(from > 0 && to < 1);
        assert.ok(to < DOORWAY_CUT.from || from > DOORWAY_CUT.to);
      }
    });

    it(`stands each board on the ${name} wall just off its own face of it`, () => {
      const [near, far] = hintsBeside(wall).map(
        (hint) => along(hint, wall.isEast).off,
      );
      assert.ok(near !== undefined && far !== undefined);
      assert.ok(near < 1 - WALL_HALF && near > 1 - 2 * WALL_HALF);
      assert.ok(far > WALL_HALF && far < 2 * WALL_HALF);
    });
  }
});

describe('firstPortal', () => {
  const first = firstPortal(rolled);

  it('stands on the first floor that has portals, and no floor above has one', () => {
    assert.equal(first.wall.n, PORTALS.first);
    assert.equal(hasPortals(PORTALS.first - 1), false);
    assert.equal(portalCount(PORTALS.first - 1), 0n);
  });

  it('is that floor’s portal 0, the one the model finds on its wall', () => {
    assert.equal(first.number, 0n);
    assert.deepEqual(portalsOf(rolled, PORTALS.first)[0], first);
    assert.deepEqual(portalAt(rolled, first.wall), first);
  });
});

describe('hintsSeen', () => {
  const portal = firstPortal(rolled);
  const sides = roomsBeside(portal.wall);

  it('shows both boards of the first portal with both its rooms in view', () => {
    assert.deepEqual(
      keysOf(hintsSeen(rolled, viewOf(sides))),
      sides.map((room) => roomKey(room)),
    );
  });

  it('shows only the board of the room in view', () => {
    const [near] = sides;
    assert.ok(near);
    assert.deepEqual(keysOf(hintsSeen(rolled, viewOf([near]))), [
      roomKey(near),
    ]);
  });

  it('hangs a board beside no other portal, of its floor or the next', () => {
    const others = [
      ...portalsOf(rolled, PORTALS.first).slice(1),
      ...portalsOf(rolled, PORTALS.first + 1),
    ];
    assert.ok(others.length > 0);
    for (const { wall } of others) {
      const rooms = roomsBeside(wall).filter(
        (room) => !sides.some((side) => roomKey(side) === roomKey(room)),
      );
      assert.deepEqual(hintsSeen(rolled, viewOf(rooms)), []);
    }
  });
});

describe('the planted world’s first portal', () => {
  const world = maze(planted.seed);
  const { wall } = firstPortal(world);

  const rooms = roomsBeside(wall);

  // A room with a door never sells, so no sale sign hangs over the hint.
  it('never sells a room beside it, whatever is bought around it', () => {
    const walls = mazeDoored(world);
    for (const room of rooms) {
      const around: Sold = new Map(
        STEPS.map((step) => [
          roomKey(stepped(room, step)),
          { mount: wallMount(walls, room), owner: 'somebody' },
        ]),
      );
      const states: readonly Sold[] = [new Map(), around];
      for (const sold of states) {
        assert.equal(
          lotSign(walls, { sold, viewer: null }, room, () => false),
          null,
        );
      }
    }
  });

  // A landing room's poster takes its first wall, which may be the hint's.
  it('drops no body into a room beside it, so no poster hangs there', async () => {
    const holeOf = await holesOf(
      planted,
      rooms.map((room) => parent(room)),
    );
    assert.deepEqual(
      rooms.filter((room) => isLanding(room, holeOf)),
      [],
    );
  });
});
