import type { Seen } from '@/cube/shared/keeping';
import type { Cell, DoorWall, EastOrSouth, Room } from '@/cube/entities/world';

import type { Sighting } from '../../sight';

/** A look at a floor, the doors opened, and the rooms stood in. */
export type Found = Sighting & {
  opened: readonly DoorWall[];
  walked: readonly Room[];
};

export const FOUND_NONE: Found = {
  rooms: [],
  sides: [],
  opened: [],
  crossed: [],
  walked: [],
};

/** The key a floor's map holds `room` by. */
export const placeOf = ({ x, y }: Cell): string => `${String(x)}/${String(y)}`;
/** A side of a room, its floor told by the map it is on. */
type SideHere = Cell & EastOrSouth;
export const eastOrSouth = ({ isEast }: SideHere): 'east' | 'south' =>
  isEast ? 'east' : 'south';
/** The key a floor's map holds `side` by. */
export const sideKey = (side: SideHere): string =>
  `${placeOf(side)}/${eastOrSouth(side)}`;

/** Which part of what is found a record of the map is in. */
export function partOf(what: Seen['what']): keyof Found {
  if (what === 'room') return 'rooms';
  if (what === 'walked') return 'walked';
  if (what === 'east' || what === 'south') return 'sides';
  // Which of the doors opened are portals is the maze's to say.
  return what.endsWith('-crossed') ? 'crossed' : 'opened';
}

/** Floor `n`'s part of `rows`, whatever their world. */
export function foundOf(n: number, rows: readonly Seen[]): Found {
  const found = {
    rooms: new Array<Room>(),
    sides: new Array<DoorWall>(),
    opened: new Array<DoorWall>(),
    crossed: new Array<DoorWall>(),
    walked: new Array<Room>(),
  } satisfies Found;
  for (const { n: on, x, y, what } of rows) {
    if (on !== n) continue;
    const room = { n, x: BigInt(x), y: BigInt(y) };
    const part = partOf(what);
    if (part === 'rooms' || part === 'walked') found[part].push(room);
    else found[part].push({ ...room, isEast: what.startsWith('east') });
  }
  return found;
}
