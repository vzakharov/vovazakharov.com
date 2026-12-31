import { type Room, roomKey } from '@/cube/entities/world';
import { arrivedInStall, pinSpotIn } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

import { carriedTo } from './rising';
import type { Start } from './start';

/** A walk that starts in the restroom `room`, before the place there for a drawing. */
export function inStall(room: Room): Start {
  const spot = pinSpotIn(plantedSetting(room));
  if (spot === null) throw new Error(`No restroom at ${roomKey(room)}`);
  return { ...carriedTo(room), pose: arrivedInStall(room, spot) };
}
