import {
  distinctRooms,
  type Room,
  roomKey,
  type Sight,
  sight,
} from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';

import { FAR, poseIn } from '../../lens';
import { lately } from './lately';

/** How many rooms' views are kept: several times as many as a body may be in next. */
const KEPT_VIEWS = 2 ** 5;

const views = lately<Sight>(KEPT_VIEWS);

/** Keeps what is `seen` from `seat`, worked out by this very code, on whichever thread. */
export const tellSeen = (seat: Room, seen: Sight): void => {
  views.tell(roomKey(seat), seen);
};

/** Whether `viewFrom` answers for `seat` at no cost. */
export const isSeen = (seat: Room): boolean => views.has(roomKey(seat));

/**
 * What an eye in `seat` sees of the planted world, every door shut. In a long
 * hall it takes a frame to work out, so it is worked out once.
 */
export const viewFrom = (seat: Room): Sight =>
  views.get(roomKey(seat), () => sight(poseIn(seat), FAR, plantedWalls));

/** What an eye that goes from `seat` on through the rooms `past` it sees on the way, overhead what it does from `seat`. */
export function viewAlong(seat: Room, past: readonly Room[]): Sight {
  const seen = [seat, ...past].map((one) => viewFrom(one));
  return {
    ...viewFrom(seat),
    near: distinctRooms(seen.flatMap(({ near }) => near)),
    above: distinctRooms(seen.flatMap(({ above }) => above)),
  };
}
