import { themeOf } from '@/cube/entities/theme';
import {
  type Find,
  type HoleOf,
  type LyingPen,
  planted,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  traits,
} from '@/cube/entities/world';
import {
  equipped,
  lyingIn,
  penLyingIn,
  type PinSpot,
  pinSpotIn,
  type Welcome,
} from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

export const rolledTraits = traits(planted.seed);

/**
 * What stands and lies in a room of the planted world, each thing in the
 * room's own frame, whatever has been taken since. Plain data, so that one
 * thread can work it out for another.
 */
export type RoomHeld = {
  setting: Setting;
  stood: ReturnType<typeof equipped>;
  find: Find | null;
  pen: LyingPen | null;
  pin: PinSpot | null;
};

/** How many rooms are kept, at some 20 KB each: many times what is in sight at once. */
const KEPT_ROOMS = 2 ** 9;

/** The rooms worked out here or told, the longest kept first. */
const kept = new Map<string, RoomHeld>();

/** Keeps `held`, worked out by another copy of this very code. */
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
  const setting = settingOf(plantedWalls, rolledTraits, room, holeOf(room));
  const find = lyingIn(setting, welcome);
  const held = {
    setting,
    stood: equipped(setting, themeOf(room.n)),
    find,
    pen: penLyingIn(setting, find, welcome),
    pin: pinSpotIn(setting),
  };
  tellHeld(held);
  return held;
}
