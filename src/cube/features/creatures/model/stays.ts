import { pick } from '@/kernel/shared/lib/collections';
import type { Ramped, Ranged } from '@/kernel/shared/typings';

import type { Passing } from '@/cube/entities/world';

import type { Climber } from './habits';
import type { Creature } from './made';
import type { FromHome, StrollAsked, Visit, Visiting } from './stroll';

/**
 * A stretch of a creature's night in one room, `from` when `to` when in seconds
 * since dusk, and the walls it comes in and goes on by: null where it climbs out
 * of its drawing there, or back into it.
 */
export type Stay = Visiting<Passing | null>;

/** How long a night is, in seconds. */
export type Lasting = { nightLasts: number };

/** A night of a creature, and how long that is. */
export type NightOut = FromHome & Lasting;

/** The seconds since dusk between which a creature is away from home. */
const awayIn = (
  { climbTakes }: Climber,
  { before, after }: NonNullable<Creature['strolls']>,
  nightLasts: number,
): Ranged => ({
  from: climbTakes + before,
  to: nightLasts - climbTakes - after,
});

/** The stroll `creature` goes for in `asked`; null for one that stays at home, and in a night too short to go anywhere. */
export function strollOf(
  creature: Creature,
  { night, hangsIn, nightLasts }: NightOut,
): StrollAsked | null {
  const { name, strolls } = creature;
  if (strolls === null) return null;
  const going = pick(strolls, 'speed', 'stays', 'withinRooms');
  const { from, to } = awayIn(creature, strolls, nightLasts);
  const outFor = to - from;
  if (outFor < strolls.stays.from) return null;
  return { name, night, hangsIn, outFor, ...going };
}

/** Where `creature` is through all of a night: at home, in the rooms of the stroll `strolledBy` found for it, and home again, one stay after another without a gap. */
export function staysOf(
  creature: Creature,
  { hangsIn, nightLasts }: NightOut,
  visits: readonly Visit[],
): Stay[] {
  const home = { room: hangsIn, isErrand: true, isRestroom: true };
  const { strolls } = creature;
  const [first, last] = [visits[0], visits.at(-1)];
  if (strolls === null || first === undefined || last === undefined) {
    return [{ ...home, from: 0, to: nightLasts, enters: null, leaves: null }];
  }
  const { from: out, to: back } = awayIn(creature, strolls, nightLasts);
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

/** Tells the rooms of a stroll, null while they are not known. */
export type Strolled = (asked: StrollAsked) => readonly Visit[] | null;

/** `staysOf` a night whose stroll is `strolled`'s to tell; null while it is not known. */
export function staysAsTold(
  creature: Creature,
  out: NightOut,
  strolled: Strolled,
): Stay[] | null {
  const asked = strollOf(creature, out);
  const visits = asked === null ? [] : strolled(asked);
  return visits && staysOf(creature, out, visits);
}

/** Which of `stretches`, one after another without a gap, second `t` falls in: the last of them to have begun, or the first before any has. */
export function begunBy<Stretch extends Ramped>(
  stretches: readonly Stretch[],
  t: number,
): Stretch {
  const [first] = stretches;
  if (first === undefined) throw new Error('Time with nothing done in it');
  return stretches.findLast(({ from }) => t >= from) ?? first;
}

/** Where in its `stays` a creature is `sinceDusk` seconds into the night. */
export const stayAt = (stays: readonly Stay[], sinceDusk: number): Stay =>
  begunBy(stays, sinceDusk);
