/** The room a round begins in. */
import { lotSign, PORTALS, type Room } from '@/cube/entities/world';

import { anyRoom } from '@/cube-backend/features/simulated-player';

import { walls } from '@/hide-and-seek/features/level';

/** The floors with portals, which are those revenants live on. */
export const HUNTED_FLOORS: readonly number[] = Array.from(
  { length: PORTALS.last - PORTALS.first + 1 },
  (_, index) => PORTALS.first + index,
);

/** Whether the game would sell `room`, any but the two a hole of its floor ends in, which pass here too. */
const isForSale = (room: Room): boolean =>
  lotSign(walls, { sold: new Map(), viewer: null }, room, () => false) !== null;

/** A room of `floor` by `chance`; where it `isOwned`, one that could be: shut on three sides, without a door. */
export function homeOn(
  floor: number,
  isOwned: boolean,
  chance: () => number,
): Room {
  const room = anyRoom(floor, chance);
  return isOwned && !isForSale(room) ? homeOn(floor, isOwned, chance) : room;
}
