import { mulberry32, type Random } from '@/kernel/shared/lib/mulberry32';

import { memo } from '@/dice/shared/lib/memo';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { DEEPEST_FLOOR, type Dice } from './maze-dice';
import {
  BEYOND,
  cellBy,
  cornerOf,
  eastOf,
  HERE,
  isOnFloor,
  type Owners,
  packed,
  type Plot,
  plotCellOf,
  southOf,
  STEPS_ROUND,
} from './maze-owners';
import { type Cell, cellsFrom, isRoom, isSameCell } from './room';

/** A wall, named by the room west (`east`) or north (`south`) of it. */
export type Wall = Cell & { across: 'east' | 'south' };

const ACROSS = ['east', 'south'] as const satisfies ReadonlyArray<
  Wall['across']
>;

export const mazeWallKey = ({ across, x, y }: Wall): string =>
  `${across}/${x}/${y}`;

/** Whether `a`, if there is one, is `b`. */
export const isSameMazeWall = (a: Wall | null, b: Wall): boolean =>
  a !== null && a.across === b.across && isSameCell(a, b);

/** The two walls each room of the `side` by `side` from `corner` names, room by room, its east one first. */
export const wallsFrom = (corner: Cell, side: number): Wall[] =>
  cellsFrom(corner, side).flatMap((room) =>
    ACROSS.map((across) => ({ across, ...room })),
  );

/** The room on the far side of a wall from the one that names it. */
export const farRoom = ({ across, x, y }: Wall): Cell =>
  across === 'east' ? { x: x + 1n, y } : { x, y: y + 1n };

/** Throws unless `wall` stands between two rooms of floor `n`, a floor the game has. */
export function assertWall(n: number, wall: Wall): void {
  if (!Number.isInteger(n) || n < 1) throw new Error(`Not a floor: ${n}`);
  if (n > DEEPEST_FLOOR) {
    throw new RangeError(`Floor ${n} is past the last, ${DEEPEST_FLOOR}`);
  }
  const { across, x, y } = wall;
  if (!isRoom(n, x, y)) {
    throw new Error(`Not a room of floor ${n}: (${x}, ${y})`);
  }
  const far = farRoom(wall);
  if (!isRoom(n, far.x, far.y)) {
    throw new Error(`No wall ${across} of (${x}, ${y}) on floor ${n}`);
  }
}

/** The deepest floor that is one region, whole. */
const UNDIVIDED = 5;

/** Whether floor `n` is one region rather than cells of a grid. */
export const isOneRegion = (n: number): boolean => n <= UNDIVIDED;

/** A wall as one number: its room's spot, and which of the room's two it is. */
export const wallSpot = (spot: number, across: Wall['across']): number =>
  2 * spot + (across === 'south' ? 1 : 0);
export const roomOfWall = (wall: number): number => Math.floor(wall / 2);
export const sideOfWall = (wall: number): Wall['across'] =>
  wall % 2 === 0 ? 'east' : 'south';

/** The wall between two rooms side by side. */
export const wallBetween = (a: number, b: number): number =>
  wallSpot(Math.min(a, b), Math.abs(a - b) === BEYOND.east ? 'east' : 'south');

/** What has its rooms counted from a plot, their spots being steps from its first. */
type Counted = { plot: Plot };

/** Rooms of a floor that are one cell's, counted from a plot they have rooms in. */
type Land = Counted & {
  /** The step to their cell from the plot's. */
  cellStep: number;
  /** Its rooms' spots, row by row. */
  rooms: readonly number[];
  isIn: ReadonlySet<number>;
  /** Its walls into each region beside it, by the step to that one's cell from the plot's. */
  borders: ReadonlyMap<number, readonly number[]>;
};

/** A region of a floor: rooms joined by corridors of their own, one way between any two. */
export type Region = Land & {
  /** Its walls that are corridors, by `wallSpot`. */
  passages: ReadonlySet<number>;
};

/** Where in `region`'s count a room of its floor near it is. */
export function spotIn({ plot }: Counted, { x, y }: Cell): number {
  const corner = cornerOf(plot.at);
  return packed(Number(x - corner.x), Number(y - corner.y));
}

/** The `wallSpot` of a wall near `region` in its count. */
export const wallSpotIn = (region: Counted, wall: Wall): number =>
  wallSpot(spotIn(region, wall), wall.across);

/** The wall a `wallSpot` of `region`'s count names. */
export const wallAt = ({ plot }: Counted, wall: number): Wall => ({
  across: sideOfWall(wall),
  ...cellBy(cornerOf(plot.at), roomOfWall(wall)),
});

/** How far apart two spots are, along whichever axis it is more. */
export const spotsApart = (a: number, b: number): number =>
  Math.max(Math.abs(eastOf(a) - eastOf(b)), Math.abs(southOf(a) - southOf(b)));

/** The walls between two rooms of a region, room by room, its east one first. */
export const insideWalls = ({ rooms, isIn }: Land): number[] =>
  rooms.flatMap((spot) =>
    ACROSS.filter((across) => isIn.has(spot + BEYOND[across])).map((across) =>
      wallSpot(spot, across),
    ),
  );

/** What a region's corridors and doorways are drawn from. */
export function regionSeed(
  rolled: Dice['bent'],
  n: number,
  cell: Cell,
): number {
  if (!isOneRegion(n)) return rolled.cell.at({ n, ...cell });
  const side = roomsAcross(n);
  return rolled.region.at({ n, x: 0n, y: 0n, w: side, h: side });
}

/** `items` in the order of one draw for each. */
export const inDrawnOrder = <T>(items: readonly T[], draw: Random): T[] =>
  items
    .map((item) => ({ item, order: draw() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item);

/** A floor that is one region, from its north-west room. */
function wholeFloor(plot: Plot): Land {
  const side = Number(roomsAcross(plot.n));
  const rooms = Array.from({ length: side * side }, (_, i) =>
    packed(i % side, Math.floor(i / side)),
  );
  return {
    plot,
    cellStep: HERE,
    rooms,
    isIn: new Set(rooms),
    borders: new Map(),
  };
}

export type Regions = {
  /** The cell the region of `room` goes by. */
  ownerOf: (n: number, room: Cell) => Cell;
  regionOf: (n: number, cell: Cell) => Region;
};

export function regions(
  rolled: Dice['bent'],
  { plotAt, ownerBy, heartOf }: Owners,
): Regions {
  const kept = memo<Region>(2 ** 10);

  function ownerOf(n: number, room: Cell): Cell {
    if (isOneRegion(n)) return { x: 0n, y: 0n };
    const plot = plotAt(n, plotCellOf(room));
    return cellBy(plot.at, ownerBy(plot, spotIn({ plot }, room)));
  }

  /** The rooms that are a cell's, out from its middle, and its walls into other cells. */
  function grown(own: Plot): Land {
    const { plot, spot: heart } = heartOf(own);
    const cellStep = ownerBy(plot, heart);
    const isIn = new Set([heart]);
    const borders = new Map<number, number[]>();
    for (const spot of isIn) {
      for (const step of STEPS_ROUND) {
        const to = spot + step;
        if (isIn.has(to) || !isOnFloor(plot, to)) continue;
        const owner = ownerBy(plot, to);
        if (owner === cellStep) {
          isIn.add(to);
          continue;
        }
        const walls = borders.get(owner) ?? [];
        borders.set(owner, walls);
        walls.push(wallBetween(spot, to));
      }
    }
    const rooms = [...isIn].toSorted((a, b) => a - b);
    return { plot, cellStep, rooms, isIn, borders };
  }

  const regionOf = (n: number, cell: Cell): Region =>
    kept(`${n}/${cell.x}/${cell.y}`, () => {
      const own = plotAt(n, cell);
      const land = isOneRegion(n) ? wholeFloor(own) : grown(own);
      const random = mulberry32(regionSeed(rolled, n, cell));
      // A whole floor takes every second draw: the maze was picked by floors laid so.
      const everySecond = (): number => {
        random();
        return random();
      };
      const draw = isOneRegion(n) ? everySecond : random;
      return { ...land, passages: corridorsOf(land, draw) };
    });

  return { ownerOf, regionOf };
}

/** A region's own corridors: its walls opened in a random order, none that would close a loop. */
function corridorsOf(land: Land, draw: Random): Set<number> {
  const root = new Map(land.rooms.map((spot) => [spot, spot]));
  const rootOf = (spot: number): number => {
    let at = spot;
    for (let up = root.get(at) ?? at; up !== at; up = root.get(at) ?? at) {
      root.set(at, root.get(up) ?? up);
      at = up;
    }
    return at;
  };
  const passages = new Set<number>();
  for (const wall of inDrawnOrder(insideWalls(land), draw)) {
    const spot = roomOfWall(wall);
    const [near, far] = [rootOf(spot), rootOf(spot + BEYOND[sideOfWall(wall)])];
    if (near === far) continue;
    root.set(near, far);
    passages.add(wall);
  }
  return passages;
}
