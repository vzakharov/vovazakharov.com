import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { WALL_HALF } from '@/cube/shared/lib/room-shape';

import { maze } from '../../maze';
import { type Room, roomKey, stepped, STEPS } from '../../room';
import { placed, wallsIn } from '../../setting';
import { priceOf } from '../../thing';
import { type Doored, holesOf, mazeDoored, planted } from '../../wall';
import type { SignMount } from './mount';
import {
  endsOf,
  lotMount,
  type Lots,
  lotSign,
  signFacets,
  signPost,
} from './sale';

/** What floor `n`'s room costs a cubic metre, its side 5 m halved a floor. */
const perCube = (n: number): number =>
  priceOf('room', n) / (5 / 2 ** (n - 1)) ** 3;

describe('priceOf', () => {
  it('prices floor 2 a cuble short of a billion and every floor at about the same rate per m³', () => {
    assert.deepEqual(
      [2, 3, 4, 5, 6, 7, 8, 9].map((n) => priceOf('room', n)),
      [
        999_999_999, 129_999_999, 15_999_999, 1_999_999, 239_999, 30_999, 3799,
        479,
      ],
    );
    for (const n of [5, 8]) {
      assert.ok(Math.abs(perCube(n) / perCube(2) - 1) < 0.05);
    }
  });

  it('sells floor 10 and every floor below at 99 cubles', () => {
    for (const n of [10, 11, 30]) assert.equal(priceOf('room', n), 99);
  });
});

/**
 * Walls with exactly `east` and `south` open and `doors` holding a door, each
 * wall named by the room west or north of it, an east wall's name with `E`.
 */
const wallsOpen = (
  east: readonly string[],
  south: readonly string[],
  doors: readonly string[] = [],
): Doored => ({
  isOpenEast: (n, x, y) => east.includes(roomKey({ n, x, y })),
  isOpenSouth: (n, x, y) => south.includes(roomKey({ n, x, y })),
  isDoor: ({ isEast, ...wall }) =>
    doors.includes(`${roomKey(wall)}${isEast ? 'E' : ''}`),
});

const room = (n: number, x: number, y: number): Room => ({
  n,
  x: BigInt(x),
  y: BigInt(y),
});

const noEnds = () => false;
const asked = (): boolean => {
  throw new Error('asked');
};

const ME = 'me';
const NOTHING: Lots = { sold: new Map(), viewer: ME };

const soldTo = (owner: string, ...rooms: Room[]): Lots => ({
  sold: new Map(rooms.map((r, at) => [roomKey(r), { owner, seq: at + 1 }])),
  viewer: ME,
});

const owned = (...rooms: Room[]): Lots => soldTo(ME, ...rooms);

const on = (
  u: number,
  v: number,
  fu: number,
  fv: number,
  onPost = false,
): SignMount => ({ at: { u, v }, facing: { u: fu, v: fv }, onPost });

/** How far in from an opening a sign beside it hangs. */
const IN = 0.16;

/** Floor 2's ends in the planted world: its landing room and its holed one. */
const isEnd = (r: Room): boolean => ['2/0/1', '2/1/0'].includes(roomKey(r));

describe('lotSign, nothing bought', () => {
  // Floor 2 as the planted world has it: (0, 0) opens east and south, (0, 1)
  // east too. Floor 1's hole lands in (0, 1); floor 2's is in (1, 0).
  const floorTwo = wallsOpen(['2/0/0', '2/0/1'], ['2/0/0']);
  const rooms = [room(2, 0, 0), room(2, 1, 0), room(2, 0, 1), room(2, 1, 1)];

  it('sells floor 2’s one dead end off the path, signed inside its way in, on the wall seen from the way there', () => {
    const sold = rooms.flatMap((r) => {
      const sign = lotSign(floorTwo, NOTHING, r, isEnd);
      return sign === null ? [] : [[roomKey(r), sign] as const];
    });
    assert.deepEqual(sold, [
      ['2/1/1', { ...on(IN, 1, 0, -1), kind: 'for-sale' }],
    ]);
  });

  it('sells nothing on floor 1', () => {
    assert.equal(lotSign(floorTwo, NOTHING, room(1, 0, 0), noEnds), null);
  });

  it('asks no end of a room the walls leave unsold', () => {
    assert.equal(lotSign(floorTwo, NOTHING, room(2, 0, 0), asked), null);
  });

  it('agrees with the planted world: floor 2 sells room (1, 1)', async () => {
    const walls = mazeDoored(maze(planted));
    const known = await holesOf(planted, [room(1, 0, 0), ...rooms]);
    const sold = rooms.filter(
      (r) => lotSign(walls, NOTHING, r, endsOf(known)) !== null,
    );
    assert.deepEqual(
      sold.map((r) => roomKey(r)),
      ['2/1/1'],
    );
  });
});

describe('lotSign, rooms bought', () => {
  // A T on floor 3: (1, 0) opens west to (0, 0), east to (2, 0) and south to
  // (1, 1), which opens on south to (1, 2); the rest is wall.
  const tee = wallsOpen(['3/0/0', '3/1/0'], ['3/1/0', '3/1/1']);

  it('reads a bought room as its own', () => {
    const bought = owned(room(3, 0, 0));
    assert.deepEqual(lotSign(tee, bought, room(3, 0, 0), asked), {
      ...on(1 - IN, 0, 0, 1),
      kind: 'yours',
    });
  });

  it('does not sell a bought room’s neighbour that has another opening', () => {
    const bought = owned(room(3, 0, 0));
    assert.equal(lotSign(tee, bought, room(3, 1, 0), noEnds), null);
  });

  it('sells, as buy more, a neighbour whose only other openings are bought', () => {
    const bought = owned(room(3, 0, 0), room(3, 2, 0));
    // Beside its opening south are the two bought, so it hangs across from it.
    assert.deepEqual(lotSign(tee, bought, room(3, 1, 0), noEnds), {
      ...on(0.5, 0, 0, 1),
      kind: 'buy-more',
    });
  });

  it('says so of a room somebody else bought, and sells what it opens onto to them alone', () => {
    const bought = soldTo('another', room(3, 0, 0), room(3, 2, 0));
    assert.deepEqual(lotSign(tee, bought, room(3, 0, 0), asked), {
      ...on(1 - IN, 0, 0, 1),
      kind: 'theirs',
    });
    const beside = (viewer: string | null) =>
      lotSign(tee, { ...bought, viewer }, room(3, 1, 0), noEnds);
    assert.equal(beside(ME), null);
    assert.equal(beside(null), null);
    assert.deepEqual(beside('another'), {
      ...on(0.5, 0, 0, 1),
      kind: 'buy-more',
    });
  });

  it('sells nobody a room between those of two owners', () => {
    const mine = { owner: ME, seq: 1 };
    const theirs = { owner: 'another', seq: 2 };
    const sold = new Map([
      [roomKey(room(3, 0, 0)), mine],
      [roomKey(room(3, 2, 0)), theirs],
    ]);
    for (const viewer of [ME, 'another', null])
      assert.equal(lotSign(tee, { sold, viewer }, room(3, 1, 0), noEnds), null);
  });

  it('calls no room the viewer’s while nobody is signed in', () => {
    const { sold } = owned(room(3, 0, 0));
    const sign = lotSign(tee, { sold, viewer: null }, room(3, 0, 0), asked);
    assert.equal(sign?.kind, 'theirs');
  });

  it('says whose a room was that the world has taken since', () => {
    const taken = { ...tee, groundOf: () => 'tunnel' as const };
    const kindFor = (lots: Lots) =>
      lotSign(taken, lots, room(3, 0, 0), asked)?.kind;
    assert.equal(kindFor(owned(room(3, 0, 0))), 'was-yours');
    assert.equal(kindFor(soldTo('another', room(3, 0, 0))), 'was-theirs');
    assert.equal(kindFor(NOTHING), undefined);
  });

  it('sells a station’s dead end as it does the maze’s, and nothing of a tunnel', () => {
    const kinds = (['station', 'tunnel'] as const).map((ground) => {
      const grounded = { ...tee, groundOf: () => ground };
      return lotSign(grounded, NOTHING, room(3, 0, 0), noEnds)?.kind;
    });
    assert.deepEqual(kinds, ['for-sale', undefined]);
  });

  it('has a sign for what is left of a suite and another for what was taken', () => {
    const suite = [room(3, 0, 0), room(3, 1, 0)];
    const halved = {
      ...tee,
      groundOf: ({ x }: Room) => (x === 1n ? 'tunnel' : 'station'),
    } as const;
    assert.deepEqual(
      suite.map((r) => lotSign(halved, owned(...suite), r, asked)?.kind),
      ['yours', 'was-yours'],
    );
  });

  it('hangs the sign inside the way in that nobody has bought', () => {
    const bought = owned(room(3, 0, 0), room(3, 2, 0), room(3, 1, 0));
    // (1, 1) opens north, onto a room bought, and south.
    assert.deepEqual(lotSign(tee, bought, room(3, 1, 1), noEnds), {
      ...on(1, 1 - IN, -1, 0),
      kind: 'buy-more',
    });
  });

  it('never sells a landing or holed room', () => {
    const bought = owned(room(3, 0, 0), room(3, 2, 0));
    assert.equal(
      lotSign(tee, bought, room(3, 1, 0), () => true),
      null,
    );
  });
});

describe('lotSign, no wall to hang on', () => {
  // A plus on floor 3: (1, 1) opens onto all four of its neighbours, each of
  // which has no other opening.
  const plus = wallsOpen(['3/0/1', '3/1/1'], ['3/1/0', '3/1/1']);
  const middle = room(3, 1, 1);
  const around = [room(3, 2, 1), room(3, 1, 2), room(3, 0, 1), room(3, 1, 0)];

  it('stands the sign on a post when every neighbour is bought', () => {
    const sign = lotSign(plus, owned(...around), middle, noEnds);
    // Counted from the east: across from its doorway, facing it.
    assert.deepEqual(sign, { ...on(0.2, 0.5, 1, 0, true), kind: 'buy-more' });
  });

  it('stands it on a post in from a bought far side with no wall beside it', () => {
    const sign = lotSign(
      plus,
      owned(...around.slice(0, 1), ...around.slice(2)),
      middle,
      noEnds,
    );
    // Open south, so the far side is north, bought, and no side is wall.
    assert.deepEqual(sign, { ...on(0.5, 0.2, 0, 1, true), kind: 'buy-more' });
  });

  it('sells no room with a door, whatever is bought, but keeps one bought', () => {
    // (2, 1) of the plus opens west only, and holds a door east.
    const doored = wallsOpen(
      ['3/0/1', '3/1/1'],
      ['3/1/0', '3/1/1'],
      ['3/2/1E'],
    );
    assert.equal(lotSign(doored, NOTHING, room(3, 2, 1), asked), null);
    assert.equal(lotSign(doored, owned(middle), room(3, 2, 1), asked), null);
    assert.deepEqual(
      lotSign(doored, owned(room(3, 2, 1)), room(3, 2, 1), asked),
      {
        ...on(IN, 1, 0, -1),
        kind: 'yours',
      },
    );
  });

  it('keeps it on the wall where there is one by the way in', () => {
    assert.deepEqual(lotSign(plus, NOTHING, room(3, 1, 0), noEnds), {
      ...on(1, 1 - IN, -1, 0),
      kind: 'for-sale',
    });
  });
});

describe('a sign on a floor with slanted walls', () => {
  const walls = mazeDoored(maze({ seed: '8675309', maze: 0 }));
  const rooms = Array.from({ length: 1024 }, (_, at) =>
    room(9, 60 + (at % 32), 60 + Math.floor(at / 32)),
  );
  const forSale = rooms.flatMap((r) => {
    const sign = lotSign(walls, NOTHING, r, noEnds);
    return sign === null ? [] : [{ room: r, sign }];
  });

  it('hangs in every dead end on half a wall that is there, by the way in', () => {
    assert.ok(forSale.length > 100);
    let bitten = 0;
    for (const { room: r, sign } of forSale) {
      const { closed, halves } = wallsIn(walls, r);
      const { at, facing, onPost } = sign;
      assert.ok(!onPost);
      const step = STEPS.findIndex(
        ([dx, dy]) => dx === 0 - facing.u && dy === 0 - facing.v,
      );
      const way = closed.indexOf(false);
      // The half of the wall by the way in: its left one where the wall is next clockwise.
      const isNext = step === (way + 1) % 4;
      assert.ok(isNext || step === (way + 3) % 4);
      assert.equal(halves[isNext ? 0 : 1][step], true);
      const [dx = 0, dy = 0] = STEPS[way] ?? [];
      const out = (at.u - 0.5) * dx + (at.v - 0.5) * dy;
      assert.ok(Math.abs(out - 0.34) < 1e-9);
      if (halves.some((half) => half.some((is, side) => is !== closed[side])))
        bitten += 1;
    }
    assert.ok(bitten > 0, 'some with half a wall gone');
  });

  it('stays where it hung once its room is bought, whatever is bought after', () => {
    let after = 0;
    for (const { room: r, sign } of forSale) {
      const lots = owned(r);
      const { kind, ...hung } = sign;
      assert.equal(kind, 'for-sale');
      assert.deepEqual(lotMount(walls, lots, r), hung);
      for (const step of STEPS) {
        const next = stepped(r, step);
        if (lotSign(walls, lots, next, noEnds)?.kind !== 'buy-more') continue;
        after += 1;
        assert.deepEqual(lotMount(walls, owned(r, next), r), hung);
      }
    }
    assert.ok(after > 0);
  });
});

describe('signPost', () => {
  const eye = room(2, 0, 0);
  const place = placed(eye, eye);

  it('stands no post under a wall sign', () => {
    assert.deepEqual(signPost(on(1, 0.5, -1, 0), eye, place), []);
  });

  it('stands a closed box from the slab up to the board under a post sign', () => {
    const sign = on(0.8, 0.5, -1, 0, true);
    const quads = signPost(sign, eye, place);
    assert.equal(quads.length, 6);
    const corners = quads.flatMap((q) => q.corners);
    const ys = corners.map((c) => c[1]);
    assert.equal(Math.min(...ys), place.origin[1]);
    const us = corners.map((c) => (c[0] - place.origin[0]) / place.roomSide);
    assert.ok(Math.min(...us) < 0.8 && Math.max(...us) > 0.8);
    assert.ok(quads.every((q) => q.surface === 'trim'));
  });
});

describe('signFacets', () => {
  const eye = room(2, 0, 0);

  it('reads a post sign from both faces, either side of the post', () => {
    const sign = on(0.8, 0.5, -1, 0, true);
    const place = placed(eye, eye);
    const facets = signFacets(sign, eye, place);
    assert.equal(facets.length, 2);
    const normals = facets.map(({ normal }) => Math.round(normal[0]) + 0);
    assert.deepEqual(normals, [-1, 1]);
    for (const { corners, normal } of facets) {
      const x = corners.reduce((sum, corner) => sum + corner[0], 0) / 4;
      const mu = (x - place.origin[0]) / place.roomSide;
      // Each face stands off the post's middle on its own side.
      assert.ok((mu - 0.8) * normal[0] > 0);
    }
  });

  for (const [du, dv] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    it(`faces into the room off its wall, facing (${du}, ${dv})`, () => {
      const sign = on((1 - du) / 2, (1 - dv) / 2, du, dv);
      const facets = signFacets(sign, eye, placed(eye, eye));
      assert.equal(facets.length, 1);
      const [only] = facets;
      assert.ok(only !== undefined);
      const { corners, normal, room: lot } = only;
      assert.equal(lot, eye);
      assert.deepEqual(
        normal.map((c) => Math.round(c) + 0),
        [du, 0, dv],
      );
      const middle = (axis: 0 | 2) =>
        corners.reduce((sum, corner) => sum + corner[axis], 0) / 4;
      const [mu, mv] = [middle(0), middle(2)];
      assert.ok(Math.abs(mu - sign.at.u) <= WALL_HALF + 0.01);
      assert.ok(Math.abs(mv - sign.at.v) <= WALL_HALF + 0.01);
      // Off the wall's face, into the room.
      assert.ok((mu - sign.at.u) * du + (mv - sign.at.v) * dv > 0);
      // Bottom edge first, top edge last.
      assert.ok(corners[0][1] < corners[3][1]);
    });
  }
});
