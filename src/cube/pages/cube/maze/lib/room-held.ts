import type { Named } from '@/kernel/shared/typings';

import { themeOf } from '@/cube/entities/theme';
import {
  calledAs,
  type Find,
  type HoleOf,
  type InSetting,
  type LyingPen,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import {
  equipped,
  lyingIn,
  penLyingIn,
  type PinSpot,
  pinSpotIn,
  type RestroomClock,
  restroomClockIn,
  type Welcome,
} from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

import { lately } from './lately';

/** A room of the planted world, and what stands in it. */
type RoomEquipped = InSetting & { stood: ReturnType<typeof equipped> };

export function equippedIn(room: Room, holeOf: HoleOf): RoomEquipped {
  const setting = plantedSetting(room, holeOf(room));
  return { setting, stood: equipped(setting, themeOf(setting.dress)) };
}

/**
 * What stands and lies in a room of the planted world, each thing in the
 * room's own frame, whatever has been taken since, and the room's name.
 * Plain data, so that one thread can work it out for another.
 */
export type RoomHeld = RoomEquipped &
  Named & {
    find: Find | null;
    pen: LyingPen | null;
    pin: PinSpot | null;
    clock: RestroomClock | null;
  };

/** How many rooms are kept, at some 20 KB each: half as many again as the widest hall has in sight at once. */
const KEPT_ROOMS = 2 ** 9;

const rooms = lately<RoomHeld>(KEPT_ROOMS);

/** Keeps `held`, worked out by this very code, on whichever thread. */
export const tellHeld = (held: RoomHeld): void => {
  rooms.tell(roomKey(held.setting.room), held);
};

/** The keys of the rooms `roomHeldIn` answers for at no cost. */
export const heldRooms = (): string[] => rooms.keys();

/**
 * What `room` holds, worked out once however many times it comes into view:
 * the planted world never moves its furniture.
 */
export const roomHeldIn = (
  room: Room,
  holeOf: HoleOf,
  welcome: Welcome,
): RoomHeld =>
  rooms.get(roomKey(room), () => {
    const { setting, stood } = equippedIn(room, holeOf);
    const find = lyingIn(setting, welcome);
    return {
      name: calledAs(room),
      setting,
      stood,
      find,
      pen: penLyingIn(setting, find, welcome),
      pin: pinSpotIn(setting),
      clock: restroomClockIn(setting),
    };
  });
