import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { type Room, roomKey, stepped, STEPS } from '../../room';
import { wallsIn } from '../../setting';
import { CORNERS, mazeDoored, opens, standsOn } from '../../wall';
import { lotMount, type Lots, lotSign, type Sign } from './sale';

const walls = mazeDoored(maze({ seed: '8675309', maze: 0 }));
const rooms = Array.from({ length: 1024 }, (_, at) => ({
  n: 9,
  x: BigInt(60 + (at % 32)),
  y: BigInt(60 + Math.floor(at / 32)),
}));

const ME = 'me';
const noEnds = () => false;
const lotsOf = (...bought: Array<readonly [Room, string]>): Lots => ({
  sold: new Map(
    bought.map(([room, owner], at) => [roomKey(room), { owner, seq: at + 1 }]),
  ),
  viewer: ME,
});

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
      const [u, v] = [at.u + facing.u * 0.01, at.v + facing.v * 0.01];
      const [east, south] = [Math.floor(u), Math.floor(v)];
      const before = standsOn(walls.slants, {
        ...room,
        x: room.x + BigInt(east),
        y: room.y + BigInt(south),
        u: u - east,
        v: v - south,
      });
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

/** The one room that `room` opens onto besides `from`; null where there are more, or none. */
function onlyWayOn(room: Room, from: Room | null): Room | null {
  const ways = STEPS.filter((step) => opens(walls, room, step))
    .map((step) => stepped(room, step))
    .filter((next) => from === null || roomKey(next) !== roomKey(from));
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
  const kindsOf = (lots: Lots) =>
    row.map((room) => lotSign(walls, lots, room, noEnds)?.kind ?? null);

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

  it('is one for each player where the rooms are not one player’s', () => {
    assert.deepEqual(
      kindsOf(lotsOf([first, ME], [second, 'another'], [third, ME])),
      ['yours', 'theirs', 'yours'],
    );
    assert.deepEqual(
      kindsOf(lotsOf([first, 'another'], [second, 'another'], [third, ME])),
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
    for (const room of apart)
      assert.equal(lotSign(walls, lots, room, noEnds)?.kind, 'yours');
  });
});
