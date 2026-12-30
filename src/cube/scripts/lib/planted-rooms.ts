import { roomsAcross } from '@/cube/shared/lib/room-shape';
import { maze, planted, type Setting } from '@/cube/entities/world';
import { plantedSetting } from '@/cube/features/player';

export const rolledMaze = maze(planted);

/** The instant every search for something to shoot starts at, in seconds since the epoch. */
export const SEARCHED_FROM = 29_000_000 * 60;

/** The planted rooms of floor `n`, the first `searched` a side at most. */
export function* settingsOn(n: number, searched: number): Generator<Setting> {
  const side = BigInt(Math.min(Number(roomsAcross(n)), searched));
  for (let x = 0n; x < side; x += 1n) {
    for (let y = 0n; y < side; y += 1n) yield plantedSetting({ n, x, y });
  }
}
