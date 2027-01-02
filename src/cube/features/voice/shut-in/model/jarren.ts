import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { type Rendering, share } from '@/sound/shared/signal';

import { type Dice, rollsUnder, span } from '../../speaking';
import { cavity, evened, folds, noiseOf, steered } from '../../straining';
import {
  type Heave,
  heaveOn,
  heavesOf,
  rollsOf,
  strainOf,
} from '../../undecided';
import { untilOver } from './ending';
import { type Knock, type Rung, struck } from './struck';

const LOUDEST = 0.62;

/** The resonances of a mouth with its teeth shut, and of it once it is thrown open, in hertz, and how wide each is. */
const CLENCHED = [
  [330, 80],
  [1650, 200],
  [2700, 260],
] as const;
const THROWN_OPEN = [
  [860, 130],
  [1480, 180],
  [2900, 260],
] as const;

/** The sheet under a rubber toe, and under all of a trainer put to it. */
const RUBBER_TOE: Rung = [
  { hertz: 205, rings: 0.045, force: 0.8 },
  { hertz: 540, rings: 0.03, force: 0.55 },
  { hertz: 1180, rings: 0.014, force: 0.35 },
];
const WHOLE_FOOT: Rung = [
  { hertz: 74, rings: 0.3, force: 1 },
  { hertz: 163, rings: 0.16, force: 0.6 },
  { hertz: 612, rings: 0.035, force: 0.4 },
];

/** A tongue against the teeth. */
const TONGUE: Rung = [
  { hertz: 1870, rings: 0.022, force: 0.7 },
  { hertz: 3240, rings: 0.014, force: 0.6 },
];

/** How many times a second her toe comes down where she has only begun to wait, and where she is done with it. */
const TAPS = { first: 2.6, last: 9 } as const;

/** Her toe, ever quicker and harder from the end of the heave `before` up to where this one is at its hardest. */
function tapsOf(
  { from, to, strainsAt }: Heave,
  before: number,
  own: Dice,
): Knock[] {
  const ends = lerp(from, to, strainsAt) - 0.07;
  const taps: Knock[] = [];
  for (let t = before; t < ends; ) {
    const gone = (t - before) / (ends - before);
    const at = rollsUnder(own, `tap/${String(taps.length)}`);
    taps.push({
      lands: t,
      hard: lerp(0.22, 1, gone ** 2),
      pitched: span(0.96, 1.05, at('where')),
    });
    t += 1 / lerp(TAPS.first, TAPS.last, gone ** 1.4);
  }
  return taps;
}

/** Two or three of her tongue, one after another, as she gasps before a heave. */
const tutsOf = ({ from, gasps }: Heave, own: Dice): Knock[] =>
  Array.from({ length: 2 + Math.floor(2 * own('tuts')) }, (_, nth) => ({
    lands: from - gasps + 0.02 + 0.17 * nth,
    hard: 0.3,
    pitched: span(0.94, 1.08, own(`tut/${String(nth)}`)),
  }));

/**
 * One who has been kept waiting by a sheet of paper: a toe tapping at it from
 * the inside quicker and quicker, a tongue clicked, a growl through shut teeth
 * that climbs until the whole foot is put to the paper, and a breath let go of.
 */
export function jarren(seed: number, seconds: number, rate: number): Rendering {
  const dice = rollsOf(seed);
  const own = rollsUnder(dice, 'jarren');
  const random = noiseOf(dice);
  const heaves = heavesOf(dice, seconds);
  const low = span(176, 214, own('low'));
  const each = heaves.map(
    (heave, nth) =>
      [
        heave,
        heaves[nth - 1]?.to ?? 0.05,
        rollsUnder(own, String(nth)),
      ] as const,
  );
  const toe = struck(
    RUBBER_TOE,
    each.flatMap(([heave, before, its]) => tapsOf(heave, before, its)),
  );
  const tuts = struck(
    TONGUE,
    each.flatMap(([heave, , its]) => tutsOf(heave, its)),
  );
  const kick = struck(
    WHOLE_FOOT,
    each.map(([{ from, to, strainsAt }, , its]) => ({
      lands: lerp(from, to, strainsAt),
      hard: 1,
      pitched: span(0.92, 1.08, its('kick')),
    })),
  );

  const folded = folds(rate, random);
  const mouth = cavity(rate, CLENCHED.length);
  const even = evened(rate);
  const quick = share(45, rate);
  const strain = { beating: low, wild: 0, halved: 0, gusts: 0 };
  let aimed = 0;
  let loud = 0;

  const steer = (t: number): void => {
    for (const knocked of [toe, tuts, kick]) knocked.steer(t);
    const heave = heaves[heaveOn(heaves, t)];
    if (heave === undefined) return;
    const { from, to, climbsBy, trembles } = heave;
    const x = (t - from) / (to - from);
    const { strained, after } = strainOf(heave, t);
    const open = smoothstep(0, 0.12, after);
    for (const [n, [hertz, width]] of CLENCHED.entries()) {
      const [opened, wider] = THROWN_OPEN[n] ?? [hertz, width];
      mouth.tune(n, lerp(hertz, opened, open), lerp(width, wider, open));
    }
    const semitones =
      1.2 * climbsBy * strained -
      5 * after +
      0.35 * strained * Math.sin(2 * Math.PI * trembles * t);
    strain.beating = low * 2 ** (semitones / 12);
    strain.wild = clamp01(0.6 * strained ** 3);
    strain.halved = 0.5 * after;
    // What is let go of in the end is breath and no voice.
    strain.gusts = 0.03 + 0.55 * open;
    aimed =
      x < 0 || x > 1
        ? 0
        : smoothstep(0, 0.1, x) *
          (0.25 + 0.75 * strained) *
          (1 - smoothstep(0.55, 1, after)) *
          untilOver(t, seconds);
  };

  return steered(seconds, rate, steer, (i) => {
    const t = i / rate;
    loud += (aimed - loud) * quick;
    const said = loud * even(mouth.run(folded(strain)));
    return (
      LOUDEST *
      Math.tanh(
        0.2 * said + 1.1 * toe.at(t) + 0.8 * tuts.at(t) + 1.6 * kick.at(t),
      )
    );
  });
}
