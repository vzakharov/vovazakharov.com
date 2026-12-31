import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Fade, fadesIn } from './fades';
import type { Box } from './lit-shape';
import {
  type Mapped,
  right,
  shown,
  shutIn,
  SIDE,
  type Side,
} from './shown.test-kit';

/** The middle of the canvas, and of the middle room, each way. */
const MIDDLE = 200;
const inRooms = (at: number): number =>
  Math.round(((at - MIDDLE) / SIDE) * 100) / 100;

/** Where the light goes out on a map of `mapped`, one a dark edge. */
const fades = (mapped: Mapped): Fade[] => [
  ...fadesIn(shown(mapped, shutIn(mapped))),
];
/** What goes out at each, straight: from where to where, off the middle room, in rooms. */
const lines = (all: readonly Fade[]) =>
  all.map(({ dimmed: [first] }) => {
    assert.ok(first !== undefined && !first.isRound);
    const { whole, gone } = first;
    return [whole, gone].map(({ x, y }) => [inRooms(x), inRooms(y)]);
  });
const rounds = (all: readonly Fade[]) =>
  all.flatMap(({ dimmed }) => dimmed.filter(({ isRound }) => isRound));

const foot = ({ top, height }: Box): number => top + height;

/** Every side of the middle room but its east one. */
const ALL_BUT_EAST: readonly Side[] = [
  [0, 0, 'south'],
  [-1, 0, 'east'],
  [0, -1, 'south'],
];

describe('the light of a room goes out', () => {
  it('at every edge nobody has looked at, and not at a wall', () => {
    const gone = lines(fades({ walked: [[0, 0]] })).map(([, to]) => to);
    assert.deepEqual(gone, [
      [0.5, 0],
      [0, 0.5],
      [-0.5, 0],
      [0, -0.5],
    ]);
    const met: Mapped = { walked: [[0, 0]], sides: ALL_BUT_EAST };
    assert.deepEqual(lines(fades(met)), [
      [
        [0.35, 0],
        [0.5, 0],
      ],
    ]);
  });

  it('at an open side with no room of the map past it, and not at a door there', () => {
    const met: Mapped = {
      walked: [[0, 0]],
      sides: [...ALL_BUT_EAST, [0, 0, 'east']],
    };
    assert.equal(fades(met).length, 0);
    const walls = ALL_BUT_EAST.map((side) => [side, 'wall'] as const);
    const [east, ...more] = fadesIn(shown(met, walls));
    assert.ok(east !== undefined);
    assert.equal(more.length, 0);
    assert.deepEqual(lines([east])[0]?.[1], [0.5, 0]);
    const door = [...walls, [[0, 0, 'east'], 'door'] as const];
    assert.equal([...fadesIn(shown(met, door))].length, 0);
  });

  it('from both sides at the edge between two rooms, when nobody has looked there', () => {
    const met = fades({
      walked: [
        [0, 0],
        [1, 0],
      ],
      sides: [
        ...ALL_BUT_EAST,
        [1, 0, 'east'],
        [1, 0, 'south'],
        [1, -1, 'south'],
      ],
    });
    assert.deepEqual(lines(met), [
      [
        [0.35, 0],
        [0.5, 0],
      ],
      [
        [0.65, 0],
        [0.5, 0],
      ],
    ]);
  });

  it('over all the light it cuts, and a little more', () => {
    const met: Mapped = { walked: [[0, 0]], sides: ALL_BUT_EAST };
    for (const { lit, dimmed } of fades(met)) {
      const [cut] = dimmed;
      assert.ok(cut !== undefined);
      for (const box of lit) {
        assert.ok(cut.top < box.top && foot(cut) > foot(box));
        assert.ok(right(cut) > right(box));
      }
    }
  });
});

describe('dark edges beside each other', () => {
  /** A row of three rooms open to each other, only the north of it unseen. */
  const ROW: Mapped = {
    walked: [
      [0, 0],
      [1, 0],
    ],
    seen: [[2, 0]],
    sides: [
      [-1, 0, 'east'],
      [0, 0, 'east'],
      [1, 0, 'east'],
      [2, 0, 'east'],
      [0, 0, 'south'],
      [1, 0, 'south'],
      [2, 0, 'south'],
    ],
  };

  it('are one edge along rooms open to each other', () => {
    const [row, ...more] = fades(ROW);
    assert.ok(row !== undefined);
    assert.equal(more.length, 0);
    const [cut, ...others] = row.dimmed;
    assert.ok(cut !== undefined);
    assert.equal(others.length, 0);
    assert.ok(cut.width > 2.7 * SIDE && cut.width < 3 * SIDE);
  });

  it('light each part as well as its rooms are known', () => {
    const [row] = fades(ROW);
    const ends = (trod: string) =>
      row?.lit
        .filter((one) => one.trod === trod)
        .map((box) => inRooms(right(box)));
    assert.equal(Math.max(...(ends('walked') ?? [])), 1.35);
    assert.equal(Math.max(...(ends('seen') ?? [])), 2.35);
  });

  it('both cut the corner of a room dark on both sides', () => {
    const [north, west] = fades({
      walked: [[0, 0]],
      sides: [
        [0, 0, 'east'],
        [0, 0, 'south'],
      ],
    }).toReversed();
    const [across, down] = [north?.dimmed[0], west?.dimmed[0]];
    assert.ok(across !== undefined && down !== undefined);
    assert.equal(across.left, down.left);
    assert.equal(across.top, down.top);
    assert.ok(inRooms(across.left) <= -0.5 && inRooms(across.top) <= -0.5);
  });

  it('go out round the corner where the way turns between them, told of once', () => {
    // The middle room opens east and south; nobody has looked into the room between.
    const met = fades({
      walked: [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
      sides: [
        ...ALL_BUT_EAST,
        [0, 0, 'east'],
        [1, -1, 'south'],
        [1, 0, 'east'],
        [-1, 1, 'east'],
        [0, 1, 'south'],
      ],
    });
    assert.equal(met.length, 2);
    const [corner, ...more] = rounds(met);
    assert.ok(corner !== undefined);
    assert.equal(more.length, 0);
    const { left, top, gone } = corner;
    for (const [at, is] of [
      [gone.x, 0.5],
      [gone.y, 0.5],
      [left, 0.35],
      [top, 0.35],
      [right(corner), 0.5],
      [foot(corner), 0.5],
    ] as const) {
      assert.equal(inRooms(at), is);
    }
  });
});
