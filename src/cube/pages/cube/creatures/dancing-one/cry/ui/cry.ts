import type { ShutIn } from '@/cube/features/voice';
import { tapeMade } from '@/cube/widgets/jukebox';

import type { CryOfNight } from '../../../scene';
import { atOnce, cryingTo, openingOf, tuneOf } from '../lib/tune';

/** The cry last asked for, null until it can be given. */
let last: { night: number; cry: ShutIn | null } | null = null;

async function ready(night: number): Promise<void> {
  const opening = openingOf(night);
  const key = `cry/${opening.song.number}`;
  const cry = cryingTo(tuneOf(await tapeMade({ key, ...opening })));
  if (last?.night === night) last = { night, cry };
}

function soon(night: number): ShutIn | null {
  if (last?.night !== night) {
    last = { night, cry: null };
    ready(night).catch(reportError);
  }
  return last.cry;
}

/**
 * The cry of the two of them on the evening of a night: what they are to dance
 * to as it falls, by a band that has no room to play in.
 */
export const dancersCry: CryOfNight = { soon, atOnce };
