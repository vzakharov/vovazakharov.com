import type { WithId } from '@/kernel/shared/typings';

import { dot3, type WithEye } from '@/gpu/shared/view';

import { minus, type Vec3 } from '@/cube/entities/world';

/** A machine's glass by its middle, in the frame of the eye that finds it. */
export type Centred = WithId & { centredAt: Vec3 };

/** A machine's glass as an eye finds it: its middle, and which way it faces. */
export type Placing = Centred & { faces: Vec3 };

/** An eye, and the way it looks. */
export type Looking = WithEye & { looks: Vec3 };

/** A machine awake, and how many milliseconds a picture of its stays up: for good, on one too far to tell. */
export type Awake = WithId & { stays: number };

/** How many machines hold a picture at once. */
export const MOST_AWAKE = 16;

/** How far off a glass is still worth a picture, in room sides: 17 m on every floor. */
const SEEN_WITHIN = 3.4;

/** How often a glass is repainted, by how far off it is, in room sides. */
const RATES = [
  { within: 0.8, every: 1000 / 40 },
  { within: 1.4, every: 1000 / 20 },
  { within: 2.2, every: 1000 / 8 },
] as const;

/** How much nearer a machine already awake counts, so that two as far off do not take turns. */
const KEPT = 0.85;

/** How much farther a machine behind the eye counts. */
const BEHIND = 2.5;

/**
 * The machines that hold a picture for an eye, the nearest first: those whose
 * glasses face it within sight, `awake` the ones that do already. One behind
 * the eye keeps the picture it has.
 */
export function awakeFor(
  machines: readonly Placing[],
  { eye, looks }: Looking,
  awake: ReadonlySet<string>,
): Awake[] {
  return machines
    .flatMap(({ id, centredAt, faces }) => {
      const to = minus(centredAt, eye);
      const off = Math.hypot(...to);
      if (off > SEEN_WITHIN || dot3(faces, to) >= 0) return [];
      const isBehind = dot3(looks, to) < -0.1;
      const counts = off * (isBehind ? BEHIND : 1) * (awake.has(id) ? KEPT : 1);
      const rate = isBehind
        ? undefined
        : RATES.find(({ within }) => off <= within);
      return [{ id, counts, stays: rate?.every ?? Infinity }];
    })
    .toSorted((a, b) => a.counts - b.counts)
    .slice(0, MOST_AWAKE)
    .map(({ id, stays }) => ({ id, stays }));
}

/**
 * How many machines about an eye have their games looked for: a minute's walk
 * of them, where an arcade has some two hundred in sight.
 */
export const MOST_SOUGHT = 48;

/**
 * The machines whose games are looked for about an eye, in the order they are:
 * those `awake`, whose glasses say that they start up, and then the rest, the
 * nearest first, whichever way they face.
 */
export function soughtFrom<At extends Placing>(
  machines: readonly At[],
  { eye }: WithEye,
  awake: readonly WithId[],
): At[] {
  const waits = new Map(awake.map(({ id }, nth) => [id, nth - awake.length]));
  return machines
    .map((machine) => {
      const { id, centredAt } = machine;
      const off = Math.hypot(...minus(centredAt, eye));
      return { machine, turn: waits.get(id) ?? off };
    })
    .toSorted((a, b) => a.turn - b.turn)
    .slice(0, MOST_SOUGHT)
    .map(({ machine }) => machine);
}

/**
 * The machines of `awake` due a new picture at `now`, the longest overdue for
 * its rate first; `painted` says when each was last given one.
 */
export const dueAt = (
  awake: readonly Awake[],
  painted: ReadonlyMap<string, number>,
  now: number,
): string[] =>
  awake
    .map(({ id, stays }) => {
      const last = painted.get(id);
      return { id, late: last === undefined ? Infinity : (now - last) / stays };
    })
    .filter(({ late }) => late >= 1)
    .toSorted((a, b) => (a.late === b.late ? 0 : b.late - a.late))
    .map(({ id }) => id);
