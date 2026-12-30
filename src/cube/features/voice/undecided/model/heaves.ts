import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged } from '@/kernel/shared/typings';

import { clamp01 } from '@/scene/shared/lib/ease';

import { among, type Dice, diceOf, rollsUnder, span } from '../../speaking';

/** How many semitones over its lowest note a cry can start from. */
const REACH = 30;

/** The semitones it may break by where it strains the most. */
const BREAKS = [-12, -7, 6, 11] as const;

type Trembled = {
  /** Tremblings a second. */
  trembles: number;
};

/** One heave against what holds it, from one second to another. */
export type Heave = Ranged &
  Trembled & {
    /** The seconds it gasps for before it begins. */
    gasps: number;
    /** Semitones over its lowest note it begins at, how many it climbs by, and how many it falls by after. */
    startsOver: number;
    climbsBy: number;
    fallsBy: number;
    /** How far through it the most of the effort is, and the share of the rest it takes to be over: little where it is choked. */
    strainsAt: number;
    lets: number;
    /** How late the effort comes: over 1, most of it near the most of it. */
    lateness: number;
    /** Semitones it breaks by where it strains the most, 0 where it does not. */
    breaks: number;
    /** Semitones to a side of each trembling. */
    trembling: number;
  };

/** All that is rolled for the cry of `seed`. */
export const rollsOf = (seed: number): Dice =>
  rollsUnder(diceOf(seed), 'undecided');

/** How hard `heave` strains at `t` seconds, 0 to 1, and how far the letting go after the most of it is. */
export function strainOf(
  { from, to, strainsAt, lets, lateness }: Heave,
  t: number,
): { strained: number; after: number } {
  const x = (t - from) / (to - from);
  const after = clamp01((x - strainsAt) / ((1 - strainsAt) * lets));
  const strained = clamp01(x / strainsAt) ** lateness * (1 - after) ** 0.8;
  return { strained, after };
}

/** The heaves `seconds` go on, each from a little higher than the last. */
export function heavesOf(dice: Dice, seconds: number): Heave[] {
  const each = span(1.5, 3, dice('each'));
  const count = Math.max(1, Math.round(seconds / each));
  const startsOver = REACH * dice('height') ** 1.2;
  const rolled = Array.from({ length: count }, (_, nth) => {
    const own = rollsUnder(dice, `heave/${String(nth)}`);
    const isChoked = own('choked') < 0.4 && nth + 1 < count;
    return {
      gasps: span(0.18, 0.55, own('gasps')),
      share: span(0.7, 1.4, own('share')),
      startsOver: startsOver + nth * span(0, 3.5, own('height')),
      climbsBy: span(2, 12, own('climbs')),
      fallsBy: isChoked ? 1 : span(5, 17, own('falls')),
      strainsAt: span(0.5, 0.78, own('peak')),
      lets: isChoked ? 0.15 : 1,
      lateness: span(0.6, 1.8, own('holds')),
      breaks: own('breaks') < 0.45 ? among(BREAKS, own('breaks/by')) : 0,
      trembles: span(6, 12, own('trembles')),
      trembling: 1.6 * own('trembling'),
    };
  });
  const sum = (of: 'gasps' | 'share'): number =>
    rolled.reduce((all, one) => all + one[of], 0);
  const perShare = Math.max(0, seconds - sum('gasps')) / sum('share');
  let over = 0;
  return rolled.map(({ share, ...heave }) => {
    const from = over + heave.gasps;
    over = from + share * perShare;
    return { ...heave, from, to: over };
  });
}

/** Which of `heaves` is on `t` seconds into them, from 0: each from the gasp for it, and the last to the end. */
export function heaveOn(heaves: readonly Heave[], t: number): number {
  const nth = heaves.findIndex(({ to }) => t < to);
  return nth === -1 ? heaves.length - 1 : nth;
}

/** A cry at an instant: which of its heaves is on, from 0, and how hard that strains, 0 to 1. */
export type Heaving = Trembled & { heave: number; strained: number };

/**
 * What the cry of `seed`, `seconds` long, is at `t` seconds into it, for
 * whatever is seen to strain with it: null while it only gasps for breath, and
 * once it is over. Its tremblings count from the start of the cry, not of the
 * heave.
 */
export function heavingAt(
  seed: number,
  seconds: number,
  t: number,
): Heaving | null {
  const heaves = heavesOf(rollsOf(seed), seconds);
  const heave = heaves.findIndex(({ from, to }) => t >= from && t < to);
  const on = heaves[heave];
  if (on === undefined) return null;
  const { strained } = strainOf(on, t);
  return { ...pick(on, 'trembles'), heave, strained };
}
