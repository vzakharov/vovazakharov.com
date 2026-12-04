import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  centredOn,
  framing,
  isShown,
  panned,
  ROOM_PIXELS,
  squareOf,
  type View,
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
const under = ({ at, side }: View, px: number, py: number) => [
  at.u + (px - SIZE.width / 2) / side,
  at.v + (py - SIZE.height / 2) / side,
];

describe('a map view', () => {
  const deep = 1n << 64n;
  const view = centredOn({ x: deep, y: deep }, { u: 0.25, v: 0.5 }, 20);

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
    assert.equal(zoomed(view, 100, SIZE, 0, 0).side, ROOM_PIXELS.most);
    assert.equal(zoomed(view, 0.01, SIZE, 0, 0).side, ROOM_PIXELS.least);
  });
});

describe('a framed floor', () => {
  const deep = 1n << 64n;

  it('shows every room, centred, the tighter axis filling the canvas', () => {
    const rooms = [
      { x: deep, y: deep },
      { x: deep + 3n, y: deep + 1n },
      { x: deep + 1n, y: deep - 1n },
    ];
    const framed = framing(rooms, SIZE);
    assert.ok(framed !== null);
    // 4 rooms across, 3 down: the height binds, at 100 / 3 less the margin.
    close(framed.side, (100 / 3) * 0.9);
    const west = squareOf(framed, SIZE, { x: deep, y: deep - 1n });
    const east = squareOf(framed, SIZE, { x: deep + 3n, y: deep + 1n });
    close(west.left + east.left + framed.side, SIZE.width);
    close(west.top + east.top + framed.side, SIZE.height);
    for (const room of rooms)
      assert.ok(isShown(squareOf(framed, SIZE, room), SIZE));
  });

  it('frames nothing where nothing is seen', () => {
    assert.equal(framing([], SIZE), null);
  });
});
