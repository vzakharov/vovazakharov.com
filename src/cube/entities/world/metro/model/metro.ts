/**
 * The metro of floor `METRO_FLOOR`, laid over the maze there: its lines run
 * along the borders of the maze's 64-room regions, and every room a track, a
 * platform or a hall touches is the metro's, open to the next one. What it
 * makes of any place it tells from there alone: no line is laid past the towns
 * next to it.
 */
import { memo } from '@/dice/shared/lib/memo';

import { charts, type WithNamed } from '../../chart';
import {
  assertWall,
  CELL_SIDE,
  cornerOfTile,
  type Cutter,
  type Doorways,
  farRoom,
  isSameMazeWall,
  type Lenses,
  PORTAL_TILE,
  type Regions,
  tileOf,
  type Wall,
  type WallKind,
  wallsFrom,
  type WithBent,
} from '../../floor';
import {
  type Crossroads,
  gateBy,
  headings,
  REGION,
  type Spot,
  squaredBetween,
  TOWN,
  type Town,
  townBy,
  tracks,
} from '../../line';
import { type Cell, cellsFrom, type GroundPose, isSameCell } from '../../room';
import { platformCameras, type Watched } from './camera';
import { metroDoors } from './doors';
import { metroLines, type WithLines } from './lines';
import {
  type Ground,
  type Grounds,
  METRO_FLOOR,
  METRO_SIDE,
  metroRoomAt,
  metroRooms,
  middleOfWall,
} from './rooms';

/**
 * Raised by one whenever a wall of the metro's floor comes to stand elsewhere,
 * `metro.test.ts` saying when: an answer kept across page loads, which holds
 * for the walls it was found among, is kept under it.
 */
export const METRO_LAYOUT = 4;

/**
 * Whether the doors between a station and the maze are openings as wide as the
 * room instead, which its arches stand in.
 */
const isArched = (): boolean =>
  process.env.NEXT_PUBLIC_CUBE_STATION_ARCHES !== 'off';

/** The floors with nothing of the metro's yet in them, and what they are laid from. */
type Land = WithBent & {
  lens: Lenses;
  regions: Regions;
  cut: Doorways;
};

/** How many crossroads there are along a side of the metro's floor. */
export const CROSSROADS_ACROSS = METRO_SIDE / REGION;

export type WithWatched = {
  /** The station at a crossroads, and its camera; null where there is none of either. */
  watchedAt: (at: Crossroads) => Watched | null;
};

/** `cut`'s walls, those of the metro's floor as the metro leaves them. */
export function metro({
  bent,
  lens,
  regions,
  cut,
}: Land): Cutter & Grounds & WithNamed & WithWatched & WithLines {
  const laidTowns = memo<Town>(2 ** 6);
  const piers = memo<Wall | null>();
  const cameras = memo<GroundPose | null>();

  const townAt = ([x, y]: Spot): Town =>
    laidTowns(`${x}/${y}`, () => {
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

  const towns = { townAt, towns: METRO_SIDE / REGION / TOWN };
  const laid = tracks({ ...towns, placeOf });
  const { stopAt, stationsNamed } = charts(towns, {
    wordOf: ([i, j]) => bent.station.at({ i, j }),
    afterDie: (own, nth) => bent.after.at({ own, nth }),
    headingsAt: headings(towns, laid),
  });
  const rooms = metroRooms(lens, laid, cut);
  const { isDoorOf, isKnocked, isBehind } = metroDoors(
    regions,
    cut,
    rooms,
    laid,
  );

  const isMaze = (room: Cell): boolean =>
    rooms.groundAt(metroRoomAt(room)) === 'maze';

  /**
   * The wall left standing in a tile that is the metro's with all about it, the
   * farthest from any track: a tile with no wall would have none for a portal.
   */
  const pierOf = (tile: Cell): Wall | null =>
    piers(`${tile.x}/${tile.y}`, () => {
      const corner = cornerOfTile(tile);
      const across = Number(PORTAL_TILE);
      if (cellsFrom(corner, across).some((room) => isMaze(room))) return null;
      const walls = wallsFrom(corner, across);
      if (walls.some((wall) => isMaze(farRoom(wall)))) return null;
      const spots = rooms.spotsBy(metroRoomAt(corner));
      const away = walls.map((wall) => {
        const middle = middleOfWall(wall);
        return Math.min(...spots.map((spot) => squaredBetween(spot, middle)));
      });
      return walls[away.indexOf(Math.max(...away))] ?? null;
    });

  const groundOf: Grounds['groundOf'] = (room): Ground =>
    room.n === METRO_FLOOR ? rooms.groundAt(metroRoomAt(room)) : 'maze';

  const stationOf: Grounds['stationOf'] = (room) => {
    if (room.n !== METRO_FLOOR) return null;
    const crossroads = rooms.crossroadsOf(metroRoomAt(room));
    return crossroads && stopAt(crossroads);
  };

  /** Whether a track comes near `room`: a region none does is the maze's own, which is not worth laying it out to learn. */
  const isByTrack = (room: Cell): boolean =>
    rooms.spotsBy(metroRoomAt(room)).length > 0;

  /** Whether nothing stands where `wall` might, both its rooms being the metro's. */
  const isPassage = (wall: Wall): boolean =>
    ![wall, farRoom(wall)].some((room) => isMaze(room)) &&
    !isSameMazeWall(pierOf(tileOf(wall)), wall);

  const hungAt = platformCameras(rooms, isPassage);
  const cameraAt = (at: Crossroads): GroundPose | null =>
    cameras(at.join('/'), () => {
      const station = laid.stationAt(at);
      if (station === null) return null;
      const { centre, halls } = station;
      return hungAt(at, halls.length > 0 ? halls : [centre]);
    });

  const watchedAt: WithWatched['watchedAt'] = (at) => {
    // Told first, for a track takes far longer to lay than a map.
    const station = stopAt(at);
    const camera = station && cameraAt(at);
    return station && camera && { station, camera };
  };

  const cameraIn: Grounds['cameraIn'] = (room) => {
    const at =
      room.n === METRO_FLOOR ? rooms.crossroadsOf(metroRoomAt(room)) : null;
    const camera = at && cameraAt(at);
    return camera && isSameCell(camera, room) ? camera : null;
  };

  const isBackroom: Grounds['isBackroom'] = (room) =>
    room.n === METRO_FLOOR && isByTrack(room) && isMaze(room) && isBehind(room);

  /** The kind of `wall`, between two rooms left to the maze: whatever leads to a backroom from any other is a door. */
  function kindLeft(wall: Wall): WallKind {
    const n = METRO_FLOOR;
    const kind = cut.cutKind(n, wall);
    if (kind === 'door') return kind;
    const far = farRoom(wall);
    if (!isByTrack(wall) && !isByTrack(far)) return kind;
    if (kind === 'wall' && !isKnocked(wall)) return kind;
    if (isBackroom({ n, ...wall }) !== isBackroom({ n, ...far })) return 'door';
    return kind === 'wall' ? 'passage' : kind;
  }

  /** The kind of a wall between `inMaze`, a room left to the maze, and `inMetro`, one that is not: a backroom keeps its door. */
  function kindBetween(wall: Wall, inMaze: Cell, inMetro: Cell): WallKind {
    if (!isDoorOf(inMaze, wall)) return 'wall';
    const isPublic =
      rooms.groundAt(metroRoomAt(inMetro)) === 'station' &&
      !isBackroom({ n: METRO_FLOOR, ...inMaze });
    return isPublic && isArched() ? 'passage' : 'door';
  }

  return {
    groundOf,
    stationOf,
    watchedAt,
    stationsNamed,
    cameraIn,
    isBackroom,
    ...metroLines(
      { towns, laid, bent, nameAt: (at) => stopAt(at)?.name ?? null },
      lens,
    ),
    spansBy: (room) =>
      room.n === METRO_FLOOR ? rooms.spansBy(metroRoomAt(room)) : [],
    cutKind: (n, wall) => {
      if (n !== METRO_FLOOR) return cut.cutKind(n, wall);
      assertWall(n, wall);
      const far = farRoom(wall);
      const [isNear, isFar] = [isMaze(wall), isMaze(far)];
      if (isNear && isFar) return kindLeft(wall);
      if (isNear) return kindBetween(wall, wall, far);
      if (isFar) return kindBetween(wall, far, wall);
      return isPassage(wall) ? 'passage' : 'wall';
    },
  };
}
