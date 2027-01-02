import type { Column } from '@/cube/shared/lib/column';
import {
  stationArch,
  stationColumn,
  stationLook,
  themeOf,
} from '@/cube/entities/theme';
import {
  type Order,
  type Room,
  stepped,
  STEPS,
  type WithDresses,
  type WithStations,
} from '@/cube/entities/world';

/** What the station `room` is of looks like; null for a room of none. */
const lookIn = ({ stationOf }: WithStations, room: Room): number | null => {
  const station = stationOf(room);
  return station && stationLook(station.seed);
};

/**
 * Which station's look a room is drawn with: its own one's, or, in a tunnel,
 * that of the one it opens into, by whose lamps it is lit. 0 by none.
 */
export function stationLookBy(walls: WithStations, room: Room): number {
  const own = lookIn(walls, room);
  if (own !== null) return own;
  for (const east of [room, stepped(room, STEPS[0]), stepped(room, STEPS[2])]) {
    for (const by of [east, stepped(east, STEPS[1]), stepped(east, STEPS[3])]) {
      const look = lookIn(walls, by);
      if (look !== null) return look;
    }
  }
  return 0;
}

/** The pillars of `room`: its station's, or those of what it is dressed as. */
function columnOf(walls: WithStations & WithDresses, room: Room): Column {
  const look = lookIn(walls, room);
  return look === null
    ? {
        halfWide: themeOf(walls.dressOf(room)).pillar,
        quarterFaces: 0,
        flares: 0,
      }
    : stationColumn(look);
}

/** What `walls`' rooms are built in: their pillars, and the arches of their stations. */
export const orderOf = (walls: WithStations & WithDresses): Order => ({
  pillarOf: (room) => columnOf(walls, room),
  archOf: ({ seed }) => stationArch(seed),
});
