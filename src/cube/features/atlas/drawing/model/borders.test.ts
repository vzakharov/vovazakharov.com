import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { centredOn, wholeFloor } from '../../chart';
import { bordersOf } from './borders';

const SIZE = { width: 200, height: 100 };
const ME = 'me';

/** Halfway across the deepest floor. */
const MIDDLE = 1n << 64n;
/** `owner`'s room `east` and `south` of the floor's middle. */
const room = (east: number, south: number, owner = ME) => ({
  x: MIDDLE + BigInt(east),
  y: MIDDLE + BigInt(south),
  owner,
  isOwn: owner === ME,
});
/** That floor, a room `side` pixels, the middle one in the canvas's middle. */
const at = (side: number) =>
  centredOn({ n: 66, x: MIDDLE, y: MIDDLE }, { u: 0.5, v: 0.5 }, side);
const all = () => true;
const none = () => false;

type Borders = ReturnType<typeof bordersOf>;

/** The box all of `borders` lie in. */
const boxOf = (borders: Borders) => {
  const stroke = borders.flatMap((border) => border.stroke);
  const xs = stroke.map(({ x }) => x);
  const ys = stroke.map(({ y }) => y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};

/** Asserts that every end of `borders` meets exactly one other, so they close. */
function assertClosed(borders: Borders): void {
  const met = new Map<string, number>();
  for (const { x, y } of borders.flatMap((border) => border.stroke)) {
    const point = `${x.toFixed(6)},${y.toFixed(6)}`;
    met.set(point, (met.get(point) ?? 0) + 1);
  }
  assert.deepEqual([...new Set(met.values())], [2]);
}

const lengthOf = (borders: Borders): number =>
  borders.reduce(
    (sum, { stroke: [from, to] }) =>
      sum + Math.hypot(to.x - from.x, to.y - from.y),
    0,
  );

describe('a bought room’s border', () => {
  it('goes round the middle of its room, clear of the walls', () => {
    const borders = bordersOf([room(0, 0)], at(50), SIZE, all);
    const { left, right, top, bottom } = boxOf(borders);
    assertClosed(borders);
    assert.ok(right - left < 50 && right - left > 25);
    assert.equal((left + right) / 2, 100);
    assert.equal((top + bottom) / 2, 50);
  });

  it('keeps a least size where its room is smaller, the viewer’s the bigger', () => {
    const view = wholeFloor(66, SIZE);
    const across = (owner: string) => {
      const { left, right } = boxOf(
        bordersOf([room(0, 0, owner)], view, SIZE, all),
      );
      return right - left;
    };
    assert.ok(across(ME) > across('them') && across('them') > 1);
  });

  it('is one about the rooms side by side of one owner', () => {
    const lone = bordersOf([room(0, 0)], at(20), SIZE, all);
    for (const [shape, sides] of [
      [[room(0, 0), room(1, 0)], 6],
      [[room(0, 0), room(1, 0), room(1, 1)], 8],
      [[room(0, 0), room(1, 0), room(0, 1), room(1, 1)], 8],
      // A ring, and the hole in it.
      [
        [-1, 0, 1].flatMap((east) =>
          [-1, 0, 1]
            .filter((south) => east !== 0 || south !== 0)
            .map((south) => room(east, south)),
        ),
        16,
      ],
    ] as const) {
      const borders = bordersOf(shape, at(20), SIZE, all);
      assertClosed(borders);
      assert.equal(borders.length, 2 * sides);
      assert.ok(lengthOf(borders) < shape.length * lengthOf(lone) + 1e-9);
    }
  });

  it('keeps two owners’ neighbouring rooms apart', () => {
    const rooms = [room(0, 0), room(1, 0, 'them'), room(2, 0, 'others')];
    const borders = bordersOf(rooms, at(20), SIZE, all);
    assert.equal(borders.length, 3 * 8);
  });

  it('goes on past the canvas’s edge where the rooms do', () => {
    const rooms = [room(0, 0), room(1, 0)];
    const narrow = { width: 20, height: 20 };
    const { right } = boxOf(bordersOf(rooms, at(20), narrow, all));
    assert.ok(right >= 20);
  });

  it('is shown for the viewer’s rooms anywhere, for others’ where the map has them', () => {
    const shownFor = (isCharted: () => boolean) =>
      new Set(
        bordersOf(
          [room(0, 0), room(2, 0, 'them')],
          at(20),
          SIZE,
          isCharted,
        ).map(({ isOwn }) => isOwn),
      );
    assert.deepEqual(shownFor(all), new Set([true, false]));
    assert.deepEqual(shownFor(none), new Set([true]));
  });

  it('is left out where none of it touches the canvas', () => {
    assert.deepEqual(bordersOf([room(-99, 0)], at(20), SIZE, all), []);
  });
});
