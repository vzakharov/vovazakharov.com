import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  centredOn,
  isShown,
  mapEnabled,
  type MapView,
  MOST_PIXELS,
  panned,
  resized,
  squareOf,
  wholeFloor,
  zoomed,
} from './view';

const SIZE = { width: 200, height: 100 };

const close = (actual: number, expected: number): void => {
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${String(actual)} is not ${String(expected)}`,
  );
};

/** The room point under pixel `(px, py)`, as `[east, south]` from the anchor's corner. */
const under = ({ at, side }: MapView, px: number, py: number) => [
  at.u + (px - SIZE.width / 2) / side,
  at.v + (py - SIZE.height / 2) / side,
];

describe('a map view', () => {
  it('appears from floor 5 unless the player chose otherwise', () => {
    assert.equal(mapEnabled(4, null), false);
    assert.equal(mapEnabled(5, null), true);
    assert.equal(mapEnabled(66, null), true);
    assert.equal(mapEnabled(1, true), true);
    assert.equal(mapEnabled(7, false), false);
  });

  const deep = 1n << 64n;
  const n = 66;
  const view = centredOn({ n, x: deep, y: deep }, { u: 0.25, v: 0.5 }, 20);

  it('puts the point it centres on in the middle, rooms by their distance', () => {
    const here = squareOf(view, SIZE, { x: deep, y: deep });
    close(here.left + 0.25 * 20, 100);
    close(here.top + 0.5 * 20, 50);
    const east = squareOf(view, SIZE, { x: deep + 1n, y: deep });
    close(east.left - here.left, 20);
  });

  it('shows only what touches the canvas', () => {
    assert.ok(isShown(squareOf(view, SIZE, { x: deep, y: deep }), SIZE));
    assert.ok(!isShown(squareOf(view, SIZE, { x: deep + 9n, y: deep }), SIZE));
    assert.ok(!isShown(squareOf(view, SIZE, { x: 0n, y: deep }), SIZE));
  });

  it('grows and shrinks a square about its middle', () => {
    const square = { left: 10, top: 20, side: 8 };
    assert.deepEqual(resized(square, 4), { left: 12, top: 22, side: 4 });
    assert.deepEqual(resized(square, 10), { left: 9, top: 19, side: 10 });
  });

  it('pans with the drag, the rooms following the pointer', () => {
    const before = squareOf(view, SIZE, { x: deep, y: deep });
    const after = squareOf(panned(view, 30, -10), SIZE, { x: deep, y: deep });
    close(after.left - before.left, 30);
    close(after.top - before.top, -10);
  });

  it('re-anchors a long pan, rooms moving by the drag alone', () => {
    const far = { x: deep - 5000n, y: deep };
    const moved = panned(view, 5000 * 20, 0);
    assert.notEqual(moved.anchor.x, view.anchor.x);
    assert.ok(Math.abs(moved.at.u) < 1);
    close(
      squareOf(moved, SIZE, far).left - squareOf(view, SIZE, far).left,
      5000 * 20,
    );
  });

  it('zooms about the pointer, within its bounds', () => {
    const at = [150, 20] as const;
    const before = under(view, ...at);
    const after = zoomed(view, 2, SIZE, ...at);
    close(after.side, 40);
    const [u, v] = under(after, ...at);
    close(u ?? Number.NaN, before[0] ?? Number.NaN);
    close(v ?? Number.NaN, before[1] ?? Number.NaN);
    assert.equal(zoomed(view, 100, SIZE, 0, 0).side, MOST_PIXELS);
  });

  it('zooms out no further than the whole floor in the frame', () => {
    const out = zoomed(view, 1e-30, SIZE, 0, 0);
    assert.equal(out.side, SIZE.height / 2 ** 65);
    assert.equal(zoomed(out, 1e-30, SIZE, 0, 0).side, out.side);
  });
});

describe('a whole floor', () => {
  it('fills the frame square, its middle in the middle', () => {
    const whole = wholeFloor(3, SIZE);
    assert.equal(whole.side, 25);
    assert.deepEqual(squareOf(whole, SIZE, { x: 0n, y: 0n }), {
      left: 50,
      top: 0,
      side: 25,
    });
    assert.equal(squareOf(whole, SIZE, { x: 3n, y: 3n }).left + 25, 150);
  });

  it('shows a one-room floor no bigger than the most a room takes', () => {
    const whole = wholeFloor(1, SIZE);
    assert.equal(whole.side, MOST_PIXELS);
    close(squareOf(whole, SIZE, { x: 0n, y: 0n }).left, 100 - MOST_PIXELS / 2);
  });

  it('places the deepest floor’s far corner on screen', () => {
    const whole = wholeFloor(66, SIZE);
    const far = squareOf(whole, SIZE, { x: (1n << 65n) - 1n, y: 0n });
    close(far.left + far.side, 150);
  });
});
