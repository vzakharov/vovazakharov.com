import type { Seen } from '@/cube/shared/keeping';
import type { Cell, DoorWall, EastOrSouth, Room } from '@/cube/entities/world';

import type { Sighting } from '../../sight';

/** A look at a floor, the doors opened and portals found, and the rooms stood in. */
export type Found = Sighting & {
  opened: readonly DoorWall[];
  portals: readonly DoorWall[];
  walked: readonly Room[];
};

export const FOUND_NONE: Found = {
  rooms: [],
  walls: [],
  opened: [],
  portals: [],
  crossed: [],
  walked: [],
};

/** The key a floor's map holds `room` by. */
export const placeOf = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;
/** A wall of a floor's map, which says itself what floor it is of. */
type WallHere = Cell & EastOrSouth;
export const eastOrSouth = ({ isEast }: WallHere): 'east' | 'south' =>
  isEast ? 'east' : 'south';
/** The key a floor's map holds `wall` by. */
export const wallKey = (wall: WallHere): string =>
  `${placeOf(wall)}/${eastOrSouth(wall)}`;
export const isPortalRow = (what: Seen['what']): boolean =>
  what.endsWith('-portal');
export const isOpenedRow = (what: Seen['what']): boolean =>
  what.endsWith('-opened');
export const isCrossedRow = (what: Seen['what']): boolean =>
  what.endsWith('-crossed');

/** Floor `n`'s part of `rows`, whatever their world. */
export function foundOf(n: number, rows: readonly Seen[]): Found {
  const rooms: Room[] = [];
  const walked: Room[] = [];
  const walls: DoorWall[] = [];
  const opened: DoorWall[] = [];
  const portals: DoorWall[] = [];
  const crossed: DoorWall[] = [];
  for (const { n: on, x, y, what } of rows) {
    if (on !== n) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    const wall = { ...room, isEast: what.startsWith('east') };
    if (what === 'room') rooms.push(room);
    else if (what === 'walked') walked.push(room);
    else if (isPortalRow(what)) portals.push(wall);
    else if (isOpenedRow(what)) opened.push(wall);
    else if (isCrossedRow(what)) crossed.push(wall);
    else walls.push(wall);
  }
  return { rooms, walls, opened, portals, crossed, walked };
}
