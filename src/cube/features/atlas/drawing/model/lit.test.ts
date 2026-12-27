import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sized } from '@/kernel/shared/typings';

import { centredOn, type Known, placeOf, wallKey } from '../../chart';
import { fadesIn, litIn, type Standing, type Trod } from './lit';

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

/** A maze with a door in every wall it has. */
const NONE_SOLID: Standing['isSolid'] = () => false;
/** One with none. */
const ALL_SOLID: Standing['isSolid'] = () => true;

/** What is lit, each by whether it is longer than a room, `[across, down]`. */
const lit = (
  drawn: Drawn,
  trod: Trod,
  {
    size = SIZE,
    isSolid = NONE_SOLID,
  }: Partial<Standing & { size: Sized }> = {},
) =>
  [...litIn(map(drawn), trod, VIEW, size, isSolid)].map(({ width, height }) => [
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
      NONE_SOLID,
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
    const boxes = [...litIn(known, 'walked', VIEW, SIZE, NONE_SOLID)];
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

  it('stops at a solid wall met since the player went through', () => {
    const wall = [[0, 0, 'east']] as const;
    const walk: Drawn = {
      walked: [
        [0, 0],
        [1, 0],
      ],
      crossed: wall,
    };
    assert.deepEqual(lit(walk, 'walked', { isSolid: ALL_SOLID }), [
      ROOM,
      EAST,
      ROOM,
    ]);
    const met: Drawn = { ...walk, walls: wall };
    assert.deepEqual(lit(met, 'walked', { isSolid: ALL_SOLID }), [ROOM, ROOM]);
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
    assert.deepEqual(lit(drawn, 'seen', { size: narrow }), [ROOM, EAST]);
  });
});

/** Where the light goes out, by room and side, of the rooms of `drawn`. */
const fades = (drawn: Drawn) => [
  ...fadesIn(map(drawn), VIEW, SIZE, NONE_SOLID),
];
/** How far each runs from the middle of the middle room, in rooms, `[across, down]`. */
const ends = (drawn: Drawn) =>
  fades(drawn).map(({ line }) =>
    [line[2], line[3]].map((at) => Math.round(((at - 200) / SIDE) * 100) / 100),
  );

describe('the light of a room goes out', () => {
  const ALL_BUT_EAST: readonly Side[] = [
    [0, 0, 'south'],
    [-1, 0, 'east'],
    [0, -1, 'south'],
  ];

  it('at every edge nobody has looked at, and at no wall met', () => {
    assert.deepEqual(ends({ walked: [[0, 0]] }), [
      [0.5, 0],
      [0, 0.5],
      [-0.5, 0],
      [0, -0.5],
    ]);
    const met: Drawn = { walked: [[0, 0]], walls: ALL_BUT_EAST };
    assert.deepEqual(ends(met), [[0.5, 0]]);
  });

  it('from both sides at the edge between two rooms, when nobody has looked there', () => {
    const [here, there, ...more] = fades({
      walked: [[0, 0]],
      seen: [[1, 0]],
      walls: [
        ...ALL_BUT_EAST,
        [1, 0, 'east'],
        [1, 0, 'south'],
        [1, -1, 'south'],
      ],
    });
    assert.ok(here !== undefined && there !== undefined);
    assert.equal(more.length, 0);
    assert.deepEqual([here.trod, there.trod].toSorted(), ['seen', 'walked']);
    // From the end of what is lit of each to the edge they share.
    const lines = [here, there].map(({ line: [from, , to] }) => [from, to]);
    assert.deepEqual(
      lines.toSorted(([a = 0], [b = 0]) => a - b),
      [
        [200 + 0.35 * SIDE, 200 + SIDE / 2],
        [200 + 0.65 * SIDE, 200 + SIDE / 2],
      ],
    );
  });

  it('nowhere a look or the player went through, nor between two rooms stood in', () => {
    const crossed: Drawn = {
      walked: [[0, 0]],
      seen: [[1, 0]],
      crossed: [[0, 0, 'east']],
    };
    assert.ok(!ends(crossed).some(([across]) => across === 0.5));
    const walked: Drawn = {
      walked: [
        [0, 0],
        [1, 0],
      ],
    };
    assert.ok(!ends(walked).some(([across]) => across === 0.5));
    assert.deepEqual(lit(walked, 'walked'), [ROOM, EAST, ROOM]);
  });

  it('over all the light it cuts, and a little more', () => {
    for (const { lit: whole, fading, line } of fades({ seen: [[0, 0]] })) {
      const [x, y] = [line[2], line[3]];
      assert.ok(fading.left < x && x < fading.left + fading.width);
      assert.ok(fading.top < y && y < fading.top + fading.height);
      const isAcross = line[1] === line[3];
      const [cut, was] = isAcross
        ? [fading.height, whole.height]
        : [fading.width, whole.width];
      assert.ok(cut > was);
    }
  });
});
