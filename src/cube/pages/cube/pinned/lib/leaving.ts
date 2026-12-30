import type { Drawing } from '@/cube/shared/backend-protocol';
<<<<<<< HEAD
import type { Climbing, Creature } from '@/cube/features/happenings';
=======
import type { OffPaper } from '@/cube/features/creatures';
>>>>>>> origin/creatures

import { type Twitch, UNSTIRRED } from './twitch';

/** The id of the sheet of id `sheet` while its creature is out of it. */
export const leftId = (sheet: string): string => `${sheet}/left`;

/** The seconds into its climb at which lines of a creature's drawing leave it, in turn. */
const leavingsOf = ({ leaves }: Creature): number[] =>
  [...new Set(Object.values(leaves))].toSorted((a, b) => a - b);

/** What the sheet a creature climbs out of shows over the paper it leaves: a frame numbered by how many of its leavings are yet to come. */
export function leavingAt({ creature, climbedFor }: Climbing): Twitch {
  const leavings = leavingsOf(creature);
  const still = leavings.filter((at) => at > climbedFor).length;
  if (still === 0) return UNSTIRRED;
  const frames = [still, still - 1, still + 1].filter(
    (frame) => frame > 0 && frame <= leavings.length,
  );
  return { frames, shown: still };
}

/** What of its drawing a creature has left on the sheet while the last `still` of its leavings are yet to come: with none, what never leaves. */
export function stillOn(creature: Creature, still: number): Drawing {
  const { lines, leaves } = creature;
  const next = leavingsOf(creature).toReversed()[still - 1] ?? Infinity;
  return Object.entries(lines)
    .filter(([line]) => (leaves[line] ?? Infinity) >= next)
    .map(([, stroke]) => stroke);
}
