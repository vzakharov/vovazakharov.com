import type { Passing } from '@/cube/entities/world';

import type { Creature } from './made';
import type { FromHome, StrollAsked, Visit, Visiting } from './stroll';

/**
 * A stretch of a creature's night in one room, `from` when `to` when in seconds
 * since dusk, and the walls it comes in and goes on by: null where it climbs out
 * of its drawing there, or back into it.
 */
export type Stay = Visiting<Passing | null>;

/** A night of a creature, and how long that is in seconds. */
export type NightOut = FromHome & { nightLasts: number };

/** The stroll `creature` goes for in `asked`; null for one that stays at home, and in a night too short to go anywhere. */
export function strollOf(
  { name, climbTakes, strolls }: Creature,
  { night, hangsIn, nightLasts }: NightOut,
): StrollAsked | null {
  if (strolls === null) return null;
  const { before, after, speed, stays } = strolls;
  const outFor = nightLasts - 2 * climbTakes - before - after;
  if (outFor < stays.from) return null;
  return { name, night, hangsIn, outFor, speed, stays };
}

/** Where `creature` is through all of a night: at home, in the rooms of the stroll `strolledBy` found for it, and home again, one stay after another without a gap. */
export function staysOf(
  { climbTakes, strolls }: Creature,
  { hangsIn, nightLasts }: NightOut,
  visits: readonly Visit[],
): Stay[] {
  const home = { room: hangsIn, isErrand: true, isRestroom: true };
  const [first, last] = [visits[0], visits.at(-1)];
  if (strolls === null || first === undefined || last === undefined) {
    return [{ ...home, from: 0, to: nightLasts, enters: null, leaves: null }];
  }
  const out = climbTakes + strolls.before;
  const back = nightLasts - climbTakes - strolls.after;
  return [
    { ...home, from: 0, to: out, enters: null, leaves: first.enters },
    ...visits.map((visit) => ({
      ...visit,
      from: out + visit.from,
      to: visit === last ? back : out + visit.to,
    })),
    { ...home, from: back, to: nightLasts, enters: last.leaves, leaves: null },
  ];
}

/** Where in its `stays` a creature is `sinceDusk` seconds into the night: the last of them to have begun. */
export function stayAt(stays: readonly Stay[], sinceDusk: number): Stay {
  const [first] = stays;
  if (first === undefined) throw new Error('A night with nowhere in it');
  return stays.findLast(({ from }) => sinceDusk >= from) ?? first;
}
