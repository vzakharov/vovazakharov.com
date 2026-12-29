import type { Named } from '@/kernel/shared/typings';

import { themeOf } from '@/cube/entities/theme';
import {
  calledAs,
  type Find,
  type HoleOf,
  type InSetting,
  type LyingPen,
  planted,
  type Room,
  roomKey,
  settingOf,
  traits,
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
import { plantedWalls } from '@/cube/features/player';

export const rolledTraits = traits(planted.seed);

/** A room of the planted world, and what stands in it. */
type RoomEquipped = InSetting & { stood: ReturnType<typeof equipped> };

export function equippedIn(room: Room, holeOf: HoleOf): RoomEquipped {
  const setting = settingOf(plantedWalls, rolledTraits, room, holeOf(room));
  return { setting, stood: equipped(setting, themeOf(room.n)) };
}

/**
 * What stands and lies in a room of the planted world, each thing in the
 * room's own frame, whatever has been taken since, and the room's name.
 * Plain data, so that one thread can work it out for another.
 */
<<<<<<< HEAD
export type RoomHeld = RoomEquipped & {
  find: Find | null;
  pen: LyingPen | null;
  pin: PinSpot | null;
  clock: RestroomClock | null;
};
=======
export type RoomHeld = RoomEquipped &
  Named & {
    find: Find | null;
    pen: LyingPen | null;
    pin: PinSpot | null;
  };
>>>>>>> origin/main

/** How many rooms are kept, at some 20 KB each: many times what is in sight at once. */
const KEPT_ROOMS = 2 ** 9;

/** The rooms worked out here or told, the longest kept first. */
const kept = new Map<string, RoomHeld>();

/** Keeps `held`, worked out by this very code, on whichever thread. */
export function tellHeld(held: RoomHeld): void {
  const key = roomKey(held.setting.room);
  const [oldest] = kept.keys();
  if (oldest !== undefined && kept.size >= KEPT_ROOMS) kept.delete(oldest);
  kept.set(key, held);
}

/** The keys of the rooms `heldIn` answers for at no cost. */
export const heldRooms = (): string[] => [...kept.keys()];

/**
 * What `room` holds, worked out once however many times it comes into view:
 * the planted world never moves its furniture.
 */
export function heldIn(room: Room, holeOf: HoleOf, welcome: Welcome): RoomHeld {
  const known = kept.get(roomKey(room));
  if (known !== undefined) return known;
  const { setting, stood } = equippedIn(room, holeOf);
  const find = lyingIn(setting, welcome);
  const held = {
    name: calledAs(room),
    setting,
    stood,
    find,
    pen: penLyingIn(setting, find, welcome),
    pin: pinSpotIn(setting),
    clock: restroomClockIn(setting),
  };
  tellHeld(held);
  return held;
}
