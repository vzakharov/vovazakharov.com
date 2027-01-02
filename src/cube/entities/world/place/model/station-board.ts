import type { WithStation } from '../../chart';
import { type Room, roomKey, stepped } from '../../room';
import type { View } from '../../sight';
import type { HoleOf, Laid } from '../../wall';
import { walledRooms } from './geometry';
import { isLanding } from './landing';
import { archMounts, type Hung, wholeWallMounts } from './mount';
import type { Signed } from './sale';

/** What of a station hangs on a wall of its own, its name or a map of the lines about it, and over either face of an arch into it, its name again. */
export type StationBoard = Hung &
  WithStation & { says: 'name' | 'map' | 'arch' };

/** What hangs in every room of a station, by how far across the floor it is from its north-west corner: its name in every other, a map in one of four. */
const HUNG_BY = ['name', 'map', 'name', null] as const;

/**
 * The boards on the walls of the stations among the rooms whose walls `view`
 * draws, one on every whole wall of a room that has any, but for the landing,
 * whose wall is its poster's, and the middle of a wall a room's sign hangs in.
 */
const wallBoards = (
  walls: Laid,
  view: View,
  holeOf: HoleOf,
  signed: readonly Signed[],
): StationBoard[] => {
  const signs = new Map(
    signed.map(({ room, sign }) => [roomKey(room), sign.at]),
  );
  return walledRooms(view).flatMap((room: Room): StationBoard[] => {
    const station = walls.stationOf(room);
    const says = HUNG_BY[Number((room.x + room.y) % BigInt(HUNG_BY.length))];
    if (station === null || !says) return [];
    if (isLanding(room, holeOf)) return [];
    const sign = signs.get(roomKey(room));
    return wholeWallMounts(walls, room)
      .filter(({ at }) => at.u !== sign?.u || at.v !== sign.v)
      .map((mount) => ({ room, mount, says, station }));
  });
};

/** The boards over the arches out of those rooms, a station's and the maze's alike. */
const archBoards = (walls: Laid, view: View): StationBoard[] =>
  walledRooms(view).flatMap((room) =>
    archMounts(walls, room).flatMap(({ step, mount }): StationBoard[] => {
      const station =
        walls.stationOf(room) ?? walls.stationOf(stepped(room, step));
      return station === null ? [] : [{ room, mount, says: 'arch', station }];
    }),
  );

/** The boards of stations that hang in the rooms whose walls `view` draws. */
export const stationBoardsSeen = (
  walls: Laid,
  view: View,
  holeOf: HoleOf,
  signed: readonly Signed[],
): StationBoard[] => [
  ...wallBoards(walls, view, holeOf, signed),
  ...archBoards(walls, view),
];
