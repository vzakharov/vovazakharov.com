import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { centredOn, type Known, placeOf, wallKey } from '../../chart';
import { litIn, type Trod } from './lit';

const SIZE = { width: 400, height: 400 };
/** Halfway across the deepest floor. */
const MIDDLE = 1n << 64n;
/** The pixels a room's side takes. */
const SIDE = 20;

type Offset = readonly [east: number, south: number];
type Side = readonly [...Offset, 'east' | 'south'];

const cell = ([east, south]: Offset) => ({
  x: MIDDLE + BigInt(east),
  y: MIDDLE + BigInt(south),
});
const keys = (walls: readonly Side[]): string[] =>
  walls.map(([east, south, side]) =>
    wallKey({ ...cell([east, south]), isEast: side === 'east' }),
  );

type Drawn = {
  seen?: readonly Offset[];
  walked?: readonly Offset[];
  walls?: readonly Side[];
  opened?: readonly Side[];
  portals?: readonly Side[];
};

/** A map of the deepest floor, everything on it so far from its middle. */
const map = ({
  seen = [],
  walked = [],
  walls = [],
  opened = [],
  portals = [],
}: Drawn): Known => ({
  rooms: new Map(
    [...seen, ...walked].map((at) => [placeOf(cell(at)), cell(at)]),
  ),
  walls: new Map(
    walls.map((wall) => {
      const [east, south, side] = wall;
      const at = { n: 66, ...cell([east, south]), isEast: side === 'east' };
      return [wallKey(at), at];
    }),
  ),
  opened: new Set(keys(opened)),
  portals: new Set(keys(portals)),
  walked: new Set(walked.map((at) => placeOf(cell(at)))),
});

/** What is lit, the middle room's square at the canvas's middle, `[across, down]` in rooms. */
const lit = (drawn: Drawn, trod: Trod, size = SIZE) =>
  [
    ...litIn(
      map(drawn),
      trod,
      centredOn({ n: 66, ...cell([0, 0]) }, { u: 0.5, v: 0.5 }, SIDE),
      size,
    ),
  ].map(({ width, height }) => [width > SIDE, height > SIDE]);

const ROOM = [false, false];
const EAST = [true, false];
const SOUTH = [false, true];

describe('what the map lights of a room', () => {
  it('is its middle, clear of its walls', () => {
    const view = centredOn(
      { n: 66, ...cell([0, 0]) },
      { u: 0.5, v: 0.5 },
      SIDE,
    );
    const [box, ...more] = litIn(
      map({ walked: [[0, 0]] }),
      'walked',
      view,
      SIZE,
    );
    assert.ok(box !== undefined);
    assert.equal(more.length, 0);
    const { left, top, width, height } = box;
    assert.ok(width < SIDE && height === width);
    assert.ok(Math.abs(left + width / 2 - 200) < 1e-9);
    assert.ok(Math.abs(top + height / 2 - 200) < 1e-9);
  });

  it('goes on into the room beside it, up to the far edge of its middle', () => {
    const view = centredOn(
      { n: 66, ...cell([0, 0]) },
      { u: 0.5, v: 0.5 },
      SIDE,
    );
    const known = map({
      walked: [
        [0, 0],
        [1, 0],
      ],
    });
    const boxes = [...litIn(known, 'walked', view, SIZE)];
    const rights = boxes.map(({ left, width }) => left + width);
    assert.equal(boxes.length, 3);
    assert.ok(Math.abs(Math.max(...rights) - 200 - 1.28 * SIDE) < 1e-9);
  });

  it('stops at a wall the map has, and passes one gone through', () => {
    const drawn: Drawn = {
      walked: [
        [0, 0],
        [0, 1],
      ],
      walls: [[0, 0, 'south']],
    };
    assert.deepEqual(lit(drawn, 'walked'), [ROOM, ROOM]);
    const opened: Drawn = { ...drawn, opened: [[0, 0, 'south']] };
    assert.deepEqual(lit(opened, 'walked'), [ROOM, SOUTH, ROOM]);
  });

  it('does not pass a portal, which leads elsewhere', () => {
    const wall = [[0, 0, 'east']] as const;
    const drawn = {
      walked: [
        [0, 0],
        [1, 0],
      ],
      walls: wall,
      opened: wall,
      portals: wall,
    } as const;
    assert.deepEqual(lit(drawn, 'walked'), [ROOM, ROOM]);
  });

  it('shows a way as only seen where either of its rooms is', () => {
    const drawn = { walked: [[0, 0]], seen: [[1, 0]] } as const;
    assert.deepEqual(lit(drawn, 'walked'), [ROOM]);
    assert.deepEqual(lit(drawn, 'seen'), [ROOM, EAST]);
  });

  it('reaches onto the canvas from a room just off it', () => {
    const narrow = { width: SIDE, height: SIDE };
    const drawn = {
      walked: [[-1, 0]],
      seen: [
        [0, 0],
        [9, 0],
      ],
    } as const;
    assert.deepEqual(lit(drawn, 'seen', narrow), [ROOM, EAST]);
  });
});
