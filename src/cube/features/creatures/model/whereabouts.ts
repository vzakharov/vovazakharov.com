import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  type InRoomOf,
  nightLasting,
  type RestroomPace,
  restroomTime,
} from '@/cube/entities/world';

import type { Creature } from './made';
import { type Stay, stayAt, staysAsTold, type Strolled } from './stays';

/**
 * The stay of its stroll a creature is on at an instant, its drawing hanging in
 * `room`, whose clock runs at `pace`. Null for as long as it is by its drawing:
 * by day, and from climbing out of it to going off, and back; and until its
 * stroll is known.
 */
export function strayedTo(
  creature: Creature,
  { room: hangsIn, pace }: InRoomOf & { pace: RestroomPace },
  at: AtEpoch,
  strolled: Strolled,
): Stay | null {
  const { night, throughNight } = restroomTime(pace, at);
  if (throughNight === null) return null;
  const nightLasts = nightLasting(pace);
  const stays = staysAsTold(creature, { night, hangsIn, nightLasts }, strolled);
  const stay = stays && stayAt(stays, throughNight * nightLasts);
  return stay?.enters && stay.leaves ? stay : null;
}
