import { type Room, roomKey, settingOf } from '@/cube/entities/world';
import { arrivedInStall, pinSpotIn } from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

import { rolledTraits } from '../../maze';
import { carriedTo } from './rising';
import type { Start } from './start';

/** A walk that starts in the restroom `room`, before the place there for a drawing. */
export function inStall(room: Room): Start {
  const spot = pinSpotIn(settingOf(plantedWalls, rolledTraits, room, null));
  if (spot === null) throw new Error(`No restroom at ${roomKey(room)}`);
  return { ...carriedTo(room), pose: arrivedInStall(room, spot) };
}
