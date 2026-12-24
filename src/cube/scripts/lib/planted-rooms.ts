import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  maze,
  mazeDoored,
  planted,
  type Room,
  type Setting,
  settingOf,
  traits,
} from '@/cube/entities/world';

export const rolledMaze = maze(planted.seed);
export const roomTraits = traits(planted.seed);
const walls = mazeDoored(rolledMaze);

/** The instant every search for something to shoot starts at, in seconds since the epoch. */
export const SEARCHED_FROM = 29_000_000 * 60;

/** The planted `room`, a hole in its slab left out. */
export const plantedSetting = (room: Room): Setting =>
  settingOf(walls, roomTraits, room, null);

/** The planted rooms of floor `n`, the first `searched` a side at most. */
export function* settingsOn(n: number, searched: number): Generator<Setting> {
  const side = BigInt(Math.min(Number(roomsAcross(n)), searched));
  for (let x = 0n; x < side; x += 1n) {
    for (let y = 0n; y < side; y += 1n) yield plantedSetting({ n, x, y });
  }
}
