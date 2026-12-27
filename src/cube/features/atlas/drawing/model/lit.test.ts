import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { centredOn, type Known, placeOf, wallKey } from '../../chart';
import { litIn, type Trod, untoldIn } from './lit';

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
  crossed?: readonly Side[];
};

/** A map of the deepest floor, everything on it so far from its middle. */
const map = ({
  seen = [],
  walked = [],
  walls = [],
  opened = [],
  portals = [],
  crossed = [],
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
  crossed: new Set(keys(crossed)),
  walked: new Set(walked.map((at) => placeOf(cell(at)))),
});

/** The middle room's square at the canvas's middle. */
const VIEW = centredOn({ n: 66, ...cell([0, 0]) }, { u: 0.5, v: 0.5 }, SIDE);

/** What is lit, each by whether it is longer than a room, `[across, down]`. */
const lit = (drawn: Drawn, trod: Trod, size = SIZE) =>
  [...litIn(map(drawn), trod, VIEW, size)].map(({ width, height }) => [
    width > SIDE,
    height > SIDE,
  ]);

const ROOM = [false, false];
const EAST = [true, false];
const SOUTH = [false, true];

describe('what the map lights of a room', () => {
  it('is its middle, clear of its walls', () => {
    const [box, ...more] = litIn(
      map({ walked: [[0, 0]] }),
      'walked',
      VIEW,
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
    const known = map({
      walked: [
        [0, 0],
        [1, 0],
      ],
    });
    const boxes = [...litIn(known, 'walked', VIEW, SIZE)];
    const rights = boxes.map(({ left, width }) => left + width);
    assert.equal(boxes.length, 3);
    // The second room's middle, and half of what is lit of it.
    const [room] = boxes;
    assert.ok(room !== undefined);
    const edge = 200 + SIDE + room.width / 2;
    assert.ok(Math.abs(Math.max(...rights) - edge) < 1e-9);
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

  it('passes a wall met where a look or the player went through since', () => {
    const wall = [[0, 0, 'east']] as const;
    const rooms: Drawn = {
      seen: [
        [0, 0],
        [1, 0],
      ],
    };
    const drawn = { ...rooms, walls: wall, crossed: wall };
    assert.deepEqual(lit(drawn, 'seen'), [ROOM, EAST, ROOM]);
  });

  it('shows a way as only seen where either of its rooms is', () => {
    const drawn = {
      walked: [[0, 0]],
      seen: [[1, 0]],
      crossed: [[0, 0, 'east']],
    } as const;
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
      crossed: [[-1, 0, 'east']],
    } as const;
    assert.deepEqual(lit(drawn, 'seen', narrow), [ROOM, EAST]);
  });
});

/** Which walls cannot be told of, those met being in the maze no more where `isGone`. */
const untold = (drawn: Drawn, isGone = false) =>
  [...untoldIn(map(drawn), VIEW, SIZE, () => isGone)].map(({ isEast }) =>
    isEast ? 'east' : 'south',
  );

describe('a wall the map cannot tell of', () => {
  const TWO: Drawn = { seen: [[0, 0]], walked: [[1, 0]] };
  const WALL = [[0, 0, 'east']] as const;

  it('is one between two rooms known, neither met nor gone through, and keeps them apart', () => {
    assert.deepEqual(untold(TWO), ['east']);
    assert.deepEqual(lit(TWO, 'seen'), [ROOM]);
    assert.deepEqual(untold({ ...TWO, walls: WALL }), []);
    assert.deepEqual(untold({ ...TWO, crossed: WALL }), []);
  });

  it('is none towards a room not known, nor between two stood in', () => {
    assert.deepEqual(untold({ seen: [[0, 0]] }), []);
    const walked: Drawn = {
      walked: [
        [0, 0],
        [1, 0],
      ],
    };
    assert.deepEqual(untold(walked), []);
    assert.deepEqual(lit(walked, 'walked'), [ROOM, EAST, ROOM]);
  });

  it('is one the maze has no more, unless it was gone through since', () => {
    assert.deepEqual(untold({ ...TWO, walls: WALL }, true), ['east']);
    assert.deepEqual(untold({ ...TWO, walls: WALL, crossed: WALL }, true), []);
  });
});
