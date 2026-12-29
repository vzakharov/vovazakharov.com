import type { Ranged } from '@/kernel/shared/typings';

import { type Dice, rollsUnder, span } from '../../speaking';

/** How many semitones over its lowest note a cry can start from. */
const REACH = 30;

/** The semitones it may break by where it strains the most. */
const BREAKS = [-12, -7, 6, 11] as const;

/** One heave against what holds it, from one second to another. */
export type Heave = Ranged & {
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
  /** Tremblings a second, and semitones to a side of each. */
  trembles: number;
  trembling: number;
};

/** The heaves `seconds` go on, each from a little higher than the last. */
export function heavesOf(dice: Dice, seconds: number): Heave[] {
  const each = span(1.5, 3, dice('each'));
  const count = Math.max(1, Math.round(seconds / each));
  const startsOver = REACH * dice('height') ** 1.2;
  const rolled = Array.from({ length: count }, (_, nth) => {
    const own = rollsUnder(dice, `heave/${String(nth)}`);
    const isChoked = own('choked') < 0.4 && nth + 1 < count;
    const by = BREAKS[Math.floor(BREAKS.length * own('breaks/by'))] ?? 0;
    return {
      gasps: span(0.18, 0.55, own('gasps')),
      share: span(0.7, 1.4, own('share')),
      startsOver: startsOver + nth * span(0, 3.5, own('height')),
      climbsBy: span(2, 12, own('climbs')),
      fallsBy: isChoked ? 1 : span(5, 17, own('falls')),
      strainsAt: span(0.5, 0.78, own('peak')),
      lets: isChoked ? 0.15 : 1,
      lateness: span(0.6, 1.8, own('holds')),
      breaks: own('breaks') < 0.45 ? by : 0,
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
