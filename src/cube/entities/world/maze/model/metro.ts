/**
 * The metro of floor `METRO_FLOOR`, laid over the maze there: its lines run
 * along the borders of the maze's 64-room regions, and every room a track, a
 * platform or a hall touches is the metro's, open to the next one. What it
 * makes of any place it tells from there alone: no line is laid past the towns
 * next to it.
 */
import { memo } from '@/dice/shared/lib/memo';

import { type Cell, cellsFrom, type Floored, type Room } from '../../room';
import type { Cutter, Doorways } from './doorways';
import type { Dice } from './maze-dice';
import { CELL_SIDE, type Lenses } from './maze-lens';
import {
  assertWall,
  farRoom,
  isSameMazeWall,
  type Regions,
  type Wall,
  wallsFrom,
} from './maze-regions';
import { metroDoors } from './metro-doors';
import { TOWN } from './metro-lattice';
import { gateBy, type Town, townBy } from './metro-lines';
import {
  type Ground,
  METRO_FLOOR,
  METRO_SIDE,
  metroRoomAt,
  metroRooms,
} from './metro-rooms';
import { middleOfWall, type Spot, squaredBetween } from './metro-spots';
import { REGION, tracks } from './metro-tracks';

/** How many rooms across a tile is: each keeps a wall for a portal, by `portal-tiles.ts`. */
const TILE = 4n;

export type Grounds = {
  /** What a room is: one of the maze's own, as any is on most floors, or of the metro's. */
  groundOf: (room: Room) => Ground;
};

/** What tells the floors with nothing of the metro's yet in them. */
type Land = {
  bent: Dice['bent'];
  lens: Lenses;
  regions: Regions;
  cut: Doorways;
};

const numberOf = ({ x, y }: Cell): number => metroRoomAt(Number(x), Number(y));

/** `cut`'s walls, those of the metro's floor as the metro leaves them. */
export function metro({ bent, lens, regions, cut }: Land): Cutter & Grounds {
  const towns = memo<Town>(2 ** 6);
  const piers = memo<Wall | null>();

  const townAt = ([x, y]: Spot): Town =>
    towns(`${x}/${y}`, () => {
      const { lines, west, north } = bent.metro.at({ x, y });
      return townBy(lines, {
        west: gateBy(west),
        north: gateBy(north),
        east: gateBy(bent.metro.at({ x: x + 1, y }).west),
        south: gateBy(bent.metro.at({ x, y: y + 1 }).north),
      });
    });

  /** The place the lens puts at `(x, y)`, told from the cell that is there. */
  function placeOf(x: number, y: number): Spot {
    const last = METRO_SIDE / CELL_SIDE - 1;
    const cellAt = (on: number): number =>
      Math.min(last, Math.floor(on / CELL_SIDE));
    const [cx, cy] = [cellAt(x), cellAt(y)];
    const [west, north] = [cx * CELL_SIDE, cy * CELL_SIDE];
    const [east, south] = lens.unlensed(
      lens.lensAt(METRO_FLOOR, { x: BigInt(cx), y: BigInt(cy) }),
      [x - west, y - north],
    );
    return [west + east, north + south];
  }

  const laid = tracks({
    townAt,
    towns: METRO_SIDE / REGION / TOWN,
    placeOf,
  });
  const rooms = metroRooms(lens, laid, cut);
  const { isDoorOf } = metroDoors(regions, cut, rooms, laid);

  const isMaze = (room: Cell): boolean =>
    rooms.groundAt(numberOf(room)) === 'maze';

  /**
   * The wall left standing in a tile that is the metro's with all about it, the
   * farthest from any track: a tile with no wall would have none for a portal.
   */
  const pierOf = ({ x, y }: Cell): Wall | null =>
    piers(`${x}/${y}`, () => {
      const corner = { x: x * TILE, y: y * TILE };
      const across = Number(TILE);
      if (cellsFrom(corner, across).some((room) => isMaze(room))) return null;
      const walls = wallsFrom(corner, across);
      if (walls.some((wall) => isMaze(farRoom(wall)))) return null;
      const spots = rooms.spotsBy(numberOf(corner));
      const away = walls.map((wall) => {
        const middle = middleOfWall(wall);
        return Math.min(...spots.map((spot) => squaredBetween(spot, middle)));
      });
      return walls[away.indexOf(Math.max(...away))] ?? null;
    });

  const groundOf = ({ n, ...room }: Floored & Cell): Ground =>
    n === METRO_FLOOR ? rooms.groundAt(numberOf(room)) : 'maze';

  return {
    groundOf,
    cutKind: (n, wall) => {
      if (n !== METRO_FLOOR) return cut.cutKind(n, wall);
      assertWall(n, wall);
      const far = farRoom(wall);
      const [isNear, isFar] = [isMaze(wall), isMaze(far)];
      if (isNear && isFar) return cut.cutKind(n, wall);
      if (isNear || isFar)
        return isDoorOf(isNear ? wall : far, wall) ? 'door' : 'wall';
      const pier = pierOf({ x: wall.x / TILE, y: wall.y / TILE });
      return isSameMazeWall(pier, wall) ? 'wall' : 'passage';
    },
  };
}
