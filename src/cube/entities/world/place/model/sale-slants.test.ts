import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';

import { maze } from '../../maze';
import {
  cellsFrom,
  type InRoom,
  type Room,
  roomKey,
  stepped,
  STEPS,
} from '../../room';
import { wallsIn } from '../../setting';
import {
  boughtFirst,
  CORNERS,
  mazeDoored,
  opens,
  standsOn,
  throughCorners,
  turnsIn,
} from '../../wall';
import type { SignMount } from './mount';
import { lotMount, type Lots, lotSign, type Sign } from './sale';

const walls = mazeDoored(maze({ seed: '8675309', maze: 0 }));
const patchOf = (side: number): Room[] =>
  cellsFrom({ x: 60n, y: 60n }, side).map((cell) => ({ n: 9, ...cell }));
const rooms = patchOf(32);

const ME = 'me';
const OTHER = 'another';
const noEnds = () => false;
const lotsOf = (...bought: Array<readonly [Room, string]>): Lots => ({
  sold: new Map(
    bought.map(([room, owner], at) => [roomKey(room), { owner, seq: at + 1 }]),
  ),
  viewer: ME,
});

const kindOf = (lots: Lots, room: Room) =>
  lotSign(walls, lots, room, noEnds)?.kind ?? null;

/** `room`'s sign with every room it opens onto bought but the one through `left`. */
function signBy(room: Room, left: number): Sign | null {
  const others = STEPS.filter(
    (step, side) => side !== left && opens(walls, room, step),
  ).map((step) => [stepped(room, step), ME] as const);
  return lotSign(walls, lotsOf(...others), room, noEnds);
}

/** The signs of every room that can be for sale, by the opening left of it. */
const signs = rooms.flatMap((room) =>
  CORNERS.filter((side) => opens(walls, room, STEPS[side])).flatMap((left) => {
    const sign = signBy(room, left);
    return sign === null ? [] : [{ room, left, sign }];
  }),
);
const aslant = signs.filter(
  ({ sign: { facing } }) => facing.u !== 0 && facing.v !== 0,
);

/** The spot of the floor just before a sign of `room`, by the square it is in. */
function beforeSign(room: Room, { at, facing }: SignMount): Room & InRoom {
  const [u, v] = [at.u + facing.u * 0.01, at.v + facing.v * 0.01];
  const [east, south] = [Math.floor(u), Math.floor(v)];
  return {
    ...room,
    x: room.x + BigInt(east),
    y: room.y + BigInt(south),
    u: u - east,
    v: v - south,
  };
}

describe('a sign on a slanted wall', () => {
  it('hangs on the line of that wall and faces the room whose it is', () => {
    assert.ok(aslant.length > 10);
    let past = 0;
    for (const { room, sign } of aslant) {
      const { at, facing, onPost } = sign;
      assert.ok(!onPost);
      assert.ok(Math.abs(Math.hypot(facing.u, facing.v) - 1) < 1e-9);
      // The middles of a square's sides are what its slanted walls join.
      const across = (Math.abs(at.u * 2 - 1) + Math.abs(at.v * 2 - 1)) / 2;
      const isPast = at.u < 0 || at.u > 1 || at.v < 0 || at.v > 1;
      if (!isPast) assert.ok(Math.abs(across - 0.5) < 1e-9);
      const before = standsOn(walls.slants, beforeSign(room, sign));
      assert.equal(roomKey(before), roomKey(room));
      if (isPast) past += 1;
    }
    assert.ok(past > 0, 'some in the corner a room has beyond its square');
    assert.ok(past < aslant.length, 'some on the wall across its own');
  });

  it('is there only where no half of a wall by the way in is', () => {
    for (const { room, left } of aslant) {
      const { closed, halves } = wallsIn(walls, room);
      const [lefts, rights] = halves;
      const [next, last] = [(left + 1) % 4, (left + 3) % 4];
      assert.ok(!(closed[next] === true && lefts[next] === true));
      assert.ok(!(closed[last] === true && rights[last] === true));
    }
  });
});

describe('a sign on a post', () => {
  it('stands only where no wall of the room is', () => {
    const posts = signs.filter(({ sign }) => sign.onPost);
    assert.ok(posts.length > 0);
    for (const { room } of posts) {
      const { halves, cuts } = wallsIn(walls, room);
      assert.ok(![...halves, cuts].some((sides) => sides.includes(true)));
    }
  });
});

/** Whether `room` has no wall to hang a sign on. */
const isBare = (room: Room): boolean => lotMount(walls, lotsOf(), room).onPost;

const besideOf = (room: Room): Room[] =>
  STEPS.filter((step) => opens(walls, room, step)).map((step) =>
    stepped(room, step),
  );

/** The one room that `room` opens onto besides `from`; null where there are more, or none. */
function onlyWayOn(room: Room, from: Room | null): Room | null {
  const ways = besideOf(room).filter(
    (next) => from === null || roomKey(next) !== roomKey(from),
  );
  return ways.length === 1 ? (ways[0] ?? null) : null;
}

describe('the sign of rooms that open into one another', () => {
  /** A dead end, the room it opens onto and the one after, each with no other way but back. */
  const [row] = rooms.flatMap((first) => {
    const second = onlyWayOn(first, null);
    const third = second && onlyWayOn(second, first);
    return second && third && onlyWayOn(third, second)
      ? [[first, second, third] as const]
      : [];
  });
  assert.ok(row !== undefined);
  const [first, second, third] = row;
  const kindsOf = (lots: Lots) => row.map((room) => kindOf(lots, room));

  it('is one for all of a player’s, in the room bought last, where it hung for sale', () => {
    const two = lotsOf([first, ME], [second, ME]);
    assert.deepEqual(kindsOf(two), [null, 'yours', 'buy-more']);
    const three = lotsOf([first, ME], [second, ME], [third, ME]);
    assert.deepEqual(kindsOf(three), [null, null, 'yours']);
    const { kind, ...forSale } =
      lotSign(walls, two, third, noEnds) ?? assert.fail();
    assert.equal(kind, 'buy-more');
    const { kind: bought, ...hung } =
      lotSign(walls, three, third, noEnds) ?? assert.fail();
    assert.equal(bought, 'yours');
    assert.deepEqual(hung, forSale);
  });

  it('is in the last bought that has a wall for it, never on a post', () => {
    const bare = rooms.filter(
      (room) =>
        isBare(room) && besideOf(room).every((beside) => !isBare(beside)),
    );
    assert.ok(bare.length > 0);
    for (const room of bare) {
      const beside = besideOf(room);
      const kinds = (lots: Lots) =>
        [...beside, room].map((one) => kindOf(lots, one));
      const mine = [...beside, room].map((one) => [one, ME] as const);
      assert.deepEqual(kinds(lotsOf(...mine)), [
        ...beside.slice(1).map(() => null),
        'yours',
        null,
      ]);
      const theirs = beside.map((one, at) => [one, `other ${at}`] as const);
      assert.deepEqual(kinds(lotsOf(...theirs, [room, ME])), [
        ...beside.map(() => 'theirs'),
        null,
      ]);
    }
  });

  it('is one for each player where the rooms are not one player’s', () => {
    assert.deepEqual(
      kindsOf(lotsOf([first, ME], [second, OTHER], [third, ME])),
      ['yours', 'theirs', 'yours'],
    );
    assert.deepEqual(
      kindsOf(lotsOf([first, OTHER], [second, OTHER], [third, ME])),
      [null, 'theirs', 'yours'],
    );
  });

  it('leaves a room without one a place to look at for whoever arrives there', () => {
    const lots = lotsOf([first, ME], [second, ME]);
    assert.deepEqual(
      lotMount(walls, lots, first),
      lotMount(walls, lotsOf([first, ME]), first),
    );
  });

  it('is one for each of two rooms side by side with a wall between them', () => {
    const [apart] = rooms.flatMap((room) =>
      STEPS.filter(
        (step) =>
          !opens(walls, room, step) &&
          [room, stepped(room, step)].every(
            (one) => STEPS.filter((to) => opens(walls, one, to)).length === 1,
          ),
      ).map((step) => [room, stepped(room, step)] as const),
    );
    assert.ok(apart !== undefined);
    const lots = lotsOf(...apart.map((room) => [room, ME] as const));
    for (const room of apart) assert.equal(kindOf(lots, room), 'yours');
  });
});

describe('two rooms that share a corner’s floor', () => {
  /** Pairs of them, each for sale while nothing is bought: rare enough to want a patch of their own. */
  const pairs = patchOf(100).flatMap((room) =>
    throughCorners(walls.slants, room)
      .filter((beside) => roomKey(room) < roomKey(beside))
      .map((beside) => [room, beside] as const)
      .filter((pair) =>
        pair.every((one) => kindOf(lotsOf(), one) === 'for-sale'),
      ),
  );
  const turned = pairs.flatMap(([one, other]) => [
    [one, other] as const,
    [other, one] as const,
  ]);
  it('are for one player: whoever bought either may buy the other, and nobody else', () => {
    assert.ok(pairs.length > 0);
    for (const [bought, left] of turned) {
      const lots = lotsOf([bought, OTHER]);
      assert.equal(kindOf(lots, left), null);
      assert.equal(kindOf({ ...lots, viewer: null }, left), null);
      assert.equal(kindOf({ ...lots, viewer: OTHER }, left), 'buy-more');
    }
  });

  it('have one sign once both are bought, in the later', () => {
    for (const [first, second] of turned) {
      const lots = lotsOf([first, ME], [second, ME]);
      assert.equal(kindOf(lots, first), null);
      assert.equal(kindOf(lots, second), 'yours');
    }
  });

  it('have one each where two players had bought them', () => {
    for (const [first, second] of turned) {
      const lots = lotsOf([first, ME], [second, OTHER]);
      assert.equal(kindOf(lots, first), 'yours');
      assert.equal(kindOf(lots, second), 'theirs');
    }
  });

  it('have the later’s sign off the corner that is the earlier’s, where it hung for sale', () => {
    let moved = 0;
    const beside = rooms.flatMap((room) =>
      throughCorners(walls.slants, room).map((first) => [first, room] as const),
    );
    for (const [first, room] of beside) {
      // Its sign is by the one way into it that is not bought.
      const ways = besideOf(room).map((way) => [way, ME] as const);
      const lots = lotsOf(...ways.slice(1), [first, ME]);
      const sign = lotMount(walls, lots, room);
      if (!sign.onPost) {
        const slants = boughtFirst(walls.slants, turnsIn(lots));
        const before = standsOn(slants, beforeSign(room, sign));
        assert.equal(roomKey(before), roomKey(room));
      }
      const both = lotsOf(...ways.slice(1), [first, ME], [room, ME]);
      assert.deepEqual(lotMount(walls, both, room), sign);
      const without = lotMount(walls, lotsOf(...ways.slice(1)), room);
      if (!isDeepStrictEqual(sign, without)) moved += 1;
    }
    assert.ok(moved > 0, 'some hang in the corner while it is theirs');
  });
});
