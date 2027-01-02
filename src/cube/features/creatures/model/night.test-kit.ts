import {
  maze,
  NIGHT,
  nightLasting,
  planted,
  type RestroomPace,
  restroomTime,
  roomAt,
  whenItSays,
} from '@/cube/entities/world';

import type { Creature } from './made';
import { staysOf, type Strolled, strollOf } from './stays';
import { strollIn } from './stroll';

/** An instant to look for nights from: nothing hangs on which. */
const EPOCH = 1_798_600_000_000;

/** A night `creature` spends out of the restroom it was pinned in, whose clock runs at `pace`: the instant its dusk falls, its stays, and its stroll found as the page's worker finds it. */
export async function nightOut(creature: Creature, pace: RestroomPace) {
  const hangsIn = roomAt(creature.restroom);
  const falls = pace.isBackwards ? 24 - NIGHT.falls : NIGHT.falls;
  // A millisecond in, whichever way the instant it falls at was rounded.
  const dusk = whenItSays(pace, falls, { epochMs: EPOCH }) + 1;
  const nightLasts = nightLasting(pace);
  const { night } = restroomTime(pace, { epochMs: dusk });
  const out = { night, hangsIn, nightLasts };
  const asked = strollOf(creature, out);
  const visits =
    asked === null ? [] : await strollIn(planted, maze(planted), asked);
  const strolled: Strolled = (stroll) =>
    stroll.night === night ? visits : null;
  return {
    creature,
    home: { room: hangsIn, pace },
    stays: staysOf(creature, out, visits),
    strolled,
    /** The instant `since` seconds after dusk. */
    instantAt: (since: number) => ({ epochMs: dusk + 1000 * since }),
  };
}
