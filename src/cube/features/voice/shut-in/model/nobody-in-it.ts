import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { type Rendering, share } from '@/sound/shared/signal';

import { type Dice, rollsUnder, span } from '../../speaking';
import {
  cavity,
  evened,
  folds,
  noiseOf,
  steered,
  wander,
} from '../../straining';
import {
  type Heave,
  heaveOn,
  heavesOf,
  rollsOf,
  strainOf,
} from '../../undecided';
import { untilOver } from './ending';
import { type Knock, type Rung, struck } from './struck';

const LOUDEST = 0.6;

/** The resonances of lips with no throat behind them in hertz, pursed and blown wide, and how wide each is: all there is for them to sound in is a nose and a beard. */
const LIPS = [
  { pursed: 310, wide: 640, width: 120 },
  { pursed: 830, wide: 1180, width: 190 },
  { pursed: 2250, wide: 2500, width: 380 },
] as const;

/** A wooden stick at the paper. */
const STICK: Rung = [
  { hertz: 228, rings: 0.07, force: 0.8 },
  { hertz: 610, rings: 0.04, force: 0.6 },
  { hertz: 1330, rings: 0.02, force: 0.4 },
];

/** One stiff hair, let go of. */
const HAIR: Rung = [
  { hertz: 1180, rings: 0.1, force: 0.35 },
  { hertz: 2710, rings: 0.06, force: 0.3 },
  { hertz: 4930, rings: 0.03, force: 0.18 },
];

/** How many hairs there are to let go of, seconds from one to the next, and how late the last is. */
const HAIRS = { count: 11, apart: 0.042, late: 0.34 } as const;

/** Two knocks before every heave, as of somebody who would like to know whether anyone is in. */
const knocksOf = ({ from, gasps }: Heave, own: Dice): Knock[] =>
  [0, 1].map((nth) => ({
    lands: from - gasps + 0.02 + nth * span(0.13, 0.17, own('knocks')),
    hard: nth === 0 ? 0.45 : 0.65,
    pitched: nth === 0 ? 0.94 : 1.05,
  }));

/** Its hairs along the paper as it pushes hardest, each a little higher, and one that is late for that. */
const hairsOf = ({ from, to, strainsAt }: Heave, own: Dice): Knock[] =>
  Array.from({ length: HAIRS.count }, (_, nth) => {
    const isLast = nth === HAIRS.count - 1;
    const after = HAIRS.apart * nth + (isLast ? HAIRS.late : 0);
    return {
      lands: lerp(from, to, strainsAt) - 0.2 + after,
      hard: 0.5 + 0.5 * own(`hair/${String(nth)}`),
      pitched: isLast ? 0.72 : 1 + 0.06 * nth,
    };
  });

/**
 * A face with no head behind it, shut in paper: two knocks, and then its lips
 * alone, blown like a horn with nothing to blow it, each time up into a
 * question; and a comb's worth of hairs let go of where it pushes hardest.
 */
export function nobodyInIt(
  seed: number,
  seconds: number,
  rate: number,
): Rendering {
  const dice = rollsOf(seed);
  const own = rollsUnder(dice, 'nobody-in-it');
  const random = noiseOf(dice);
  const heaves = heavesOf(dice, seconds);
  const low = span(92, 118, own('low'));
  const each = heaves.map(
    (heave, nth) => [heave, rollsUnder(own, String(nth))] as const,
  );
  const sticks = struck(
    STICK,
    each.flatMap(([heave, its]) => knocksOf(heave, its)),
  );
  const hairs = struck(
    HAIR,
    each.flatMap(([heave, its]) => hairsOf(heave, its)),
  );

  const folded = folds(rate, random);
  const mouth = cavity(rate, LIPS.length);
  const even = evened(rate);
  const drift = wander(4, random);
  const quick = share(40, rate);
  const strain = { beating: low, wild: 0, halved: 0, gusts: 0 };
  let aimed = 0;
  let loud = 0;

  const steer = (t: number, tick: number): void => {
    sticks.steer(t);
    hairs.steer(t);
    const heave = heaves[heaveOn(heaves, t)];
    if (heave === undefined) return;
    const { from, to, climbsBy, trembles } = heave;
    const x = (t - from) / (to - from);
    const { strained, after } = strainOf(heave, t);
    for (const [n, { pursed, wide, width }] of LIPS.entries()) {
      const blown = lerp(pursed, wide, strained * (1 - 0.6 * after));
      mouth.tune(n, blown * (1 + 0.02 * drift(tick)), width);
    }
    const semitones =
      // A question goes up at its end, whatever it cost to get there.
      0.35 * climbsBy * strained +
      6 * smoothstep(0.55, 0.95, x) +
      0.5 * strained * Math.sin(2 * Math.PI * trembles * t);
    strain.beating = low * 2 ** (semitones / 12);
    strain.wild = clamp01(0.35 * strained ** 2);
    strain.halved = 0.6 * strained;
    strain.gusts = 0.05 + 0.1 * strained;
    // Lips that are blown flap.
    const flaps = 0.72 + 0.28 * Math.sin(2 * Math.PI * (17 + 6 * strained) * t);
    aimed =
      x < 0 || x > 1
        ? 0
        : smoothstep(0, 0.07, x) *
          (0.3 + 0.7 * strained) *
          lerp(1, flaps, strained) *
          (1 - smoothstep(0.85, 1, x)) *
          untilOver(t, seconds);
  };

  return steered(seconds, rate, steer, (i) => {
    const t = i / rate;
    loud += (aimed - loud) * quick;
    const blown = loud * even(mouth.run(folded(strain)));
    return (
      LOUDEST * Math.tanh(0.8 * blown + 0.75 * sticks.at(t) + 0.4 * hairs.at(t))
    );
  });
}
