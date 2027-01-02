import type { WithStation } from '../../chart';
import type { Room } from '../../room';
import type { View } from '../../sight';
import type { HoleOf, Laid } from '../../wall';
import { walledRooms } from './geometry';
import { isLanding } from './landing';
import { type Hung, wholeWallMounts } from './mount';

/** What of a station hangs on a wall of its own: its name, or a map of the lines about it. */
export type StationBoard = Hung & WithStation & { says: 'name' | 'map' };

/** What hangs in every room of a station, by how far across the floor it is from its north-west corner: its name in every other, a map in one of four. */
const HUNG_BY = ['name', 'map', 'name', null] as const;

/**
 * The boards of the stations among the rooms whose walls `view` draws, one on
 * every whole wall of a room that has any, but for the landing, whose wall is
 * its poster's, and a room somebody had bought, whose sign says so.
 */
export const stationBoardsSeen = (
  walls: Laid,
  view: View,
  holeOf: HoleOf,
  isBought: (room: Room) => boolean,
): StationBoard[] =>
  walledRooms(view).flatMap((room: Room): StationBoard[] => {
    const station = walls.stationOf(room);
    const says = HUNG_BY[Number((room.x + room.y) % BigInt(HUNG_BY.length))];
    if (station === null || !says) return [];
    if (isLanding(room, holeOf) || isBought(room)) return [];
    return wholeWallMounts(walls, room).map((mount) => ({
      room,
      mount,
      says,
      station,
    }));
  });
