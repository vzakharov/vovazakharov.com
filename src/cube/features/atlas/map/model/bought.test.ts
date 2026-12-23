import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Lots } from '@/cube/entities/world';

import { boughtFrom, platesOf } from './bought';
import { centredOn, wholeFloor } from './view';

const ME = 'me';
const MOUNT = { at: { u: 1, v: 0.5 }, facing: { u: -1, v: 0 }, onPost: false };
const SIZE = { width: 200, height: 100 };

/** The rooms of `owners`, by key, as `viewer` sees them. */
const lotsOf = (
  owners: Record<string, string>,
  viewer: string | null = ME,
): Lots => ({
  viewer,
  sold: new Map(
    Object.entries(owners).map(([key, owner]) => [
      key,
      { mount: MOUNT, owner },
    ]),
  ),
});

/** Halfway across the deepest floor. */
const x = 1n << 64n;
const own = { x, y: x, isOwn: true };
const theirs = { x: x + 1n, y: x, isOwn: false };
/** That floor, a room `side` pixels, `own`'s middle in the middle. */
const at = (side: number) =>
  centredOn({ n: 66, x, y: x }, { u: 0.5, v: 0.5 }, side);
const all = () => true;
const none = () => false;

/** Whose the plates shown are, the map having what `isCharted` says. */
const shownFor = (isCharted: () => boolean) =>
  platesOf([own, theirs], at(20), SIZE, isCharted).map(({ isOwn }) => isOwn);

describe('the rooms bought', () => {
  it('are given floor by floor, each with whose it is', () => {
    const lots = lotsOf({ '6/1/2': ME, '6/3/4': 'them', '7/5/6': ME });
    const on = boughtFrom(() => lots);
    assert.deepEqual(on(6), [
      { x: 1n, y: 2n, isOwn: true },
      { x: 3n, y: 4n, isOwn: false },
    ]);
    assert.deepEqual(on(7), [{ x: 5n, y: 6n, isOwn: true }]);
    assert.deepEqual(on(8), []);
  });

  it('are nobody’s own where nobody is signed in', () => {
    const lots = lotsOf({ '6/1/2': ME }, null);
    assert.deepEqual(boughtFrom(() => lots)(6), [
      { x: 1n, y: 2n, isOwn: false },
    ]);
  });

  it('take in a purchase at the next look, and are sorted once until then', () => {
    let lots = lotsOf({ '6/1/2': 'them' });
    const on = boughtFrom(() => lots);
    const before = on(6);
    assert.equal(on(6), before);
    lots = lotsOf({ '6/1/2': 'them', '6/3/4': ME });
    assert.deepEqual(on(6), [...before, { x: 3n, y: 4n, isOwn: true }]);
  });
});

describe('a bought room’s plate', () => {
  it('lies in the middle of its room, clear of the walls', () => {
    const [plate] = platesOf([own], at(50), SIZE, all);
    assert.ok(plate !== undefined);
    assert.ok(plate.side < 50 && plate.side > 25);
    assert.equal(plate.left + plate.side / 2, 100);
    assert.equal(plate.top + plate.side / 2, 50);
  });

  it('keeps a least size where its room is smaller, the viewer’s the bigger', () => {
    const view = wholeFloor(66, SIZE);
    const [mine, other] = platesOf([own, theirs], view, SIZE, all);
    assert.ok(mine !== undefined && other !== undefined);
    assert.ok(mine.side > other.side && other.side > 1);
    // The room is the floor's middle, and the floor the canvas's.
    assert.equal(mine.left + mine.side / 2, 100);
    assert.equal(mine.top + mine.side / 2, 50);
  });

  it('shows the viewer’s rooms anywhere, others’ where the map has them', () => {
    assert.deepEqual(shownFor(all), [true, false]);
    assert.deepEqual(shownFor(none), [true]);
  });

  it('is left out where none of it touches the canvas', () => {
    const far = { ...own, x: 0n };
    assert.deepEqual(platesOf([far], at(20), SIZE, all), []);
  });
});
