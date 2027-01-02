import {
  maze,
  planted,
  type RestroomPace,
  roomAt,
} from '@/cube/entities/world';

import type { Creature } from './made';
import { nextNightOf } from './night';
import type { Strolled } from './stays';

/** An instant to look for nights from: nothing hangs on which. */
const EPOCH = 1_798_600_000_000;

/** A night `creature` spends out of the restroom it was pinned in, whose clock runs at `pace`: its stays, its stroll as the page's worker tells it, and the instants of it. */
export async function nightOut(creature: Creature, pace: RestroomPace) {
  const home = { room: roomAt(creature.restroom), pace };
  const at = { epochMs: EPOCH };
  const found = await nextNightOf(maze(planted), creature, home, at);
  const { night, fallsAt, visits, stays } = found;
  const strolled: Strolled = (stroll) =>
    stroll.night === night ? visits : null;
  return {
    creature,
    home,
    stays,
    strolled,
    /** The instant `since` seconds after dusk, a millisecond late for no rounding to put it before. */
    instantAt: (since: number) => ({ epochMs: fallsAt + 1 + 1000 * since }),
  };
}
