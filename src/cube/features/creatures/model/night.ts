import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  DAY_HOURS,
  NIGHT,
  nightLasting,
  type PacedRoom,
  planted,
  restroomTime,
  type RolledMaze,
  whenItSays,
} from '@/cube/entities/world';

import type { Creature } from './made';
import { type NightOut, staysOf, strollOf } from './stays';
import { strollIn, type Visit } from './stroll';

/** The rooms of the stroll `creature` goes for on a night in the planted world, found there and then: none where it stays at home. */
export async function visitsOf(
  rolled: RolledMaze,
  creature: Creature,
  out: NightOut,
): Promise<Visit[]> {
  const asked = strollOf(creature, out);
  return asked === null ? [] : strollIn(planted, rolled, asked);
}

/** The first night to fall from an instant on in the restroom `creature` climbs out of: when it does, in ms since the epoch, and where the creature is through it. */
export async function nextNightOf(
  rolled: RolledMaze,
  creature: Creature,
  { room: hangsIn, pace }: PacedRoom,
  at: AtEpoch,
) {
  const falls = pace.isBackwards ? DAY_HOURS - NIGHT.falls : NIGHT.falls;
  const fallsAt = whenItSays(pace, falls, at);
  // A millisecond in, whichever way the instant it falls at was rounded.
  const { night } = restroomTime(pace, { epochMs: fallsAt + 1 });
  const out = { night, hangsIn, nightLasts: nightLasting(pace) };
  const visits = await visitsOf(rolled, creature, out);
  return { ...out, fallsAt, visits, stays: staysOf(creature, out, visits) };
}
