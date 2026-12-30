import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { noise, type Rendering, share } from '@/sound/shared/signal';

import { type Dice, rollsUnder, span } from '../../speaking';
import { cavity, evened, folds, steered, wander } from '../../straining';
import { type Heave, heavesOf, rollsOf, strainOf } from '../../undecided';
import { type Knock, type Rung, struck } from './struck';

const LOUDEST = 0.6;

/** The resonances of a mouth kept shut, all of it out by the nose, in hertz, and how wide each is. */
const HUMMED = [
  { hertz: 270, width: 70 },
  { hertz: 960, width: 170 },
  { hertz: 2150, width: 320 },
] as const;

/** How much of a voice the sack about its head lets by, in hertz, and how much more a heave gets out of it. */
const CLOTH = { lets: 520, strained: 900 } as const;

/** The sheet under a thin dry foot, and under all of a box thrown at it. */
const FOOT: Rung = [
  { hertz: 310, rings: 0.05, force: 0.5 },
  { hertz: 870, rings: 0.028, force: 0.6 },
  { hertz: 1490, rings: 0.017, force: 0.5 },
];
const BOX: Rung = [
  { hertz: 92, rings: 0.24, force: 0.9 },
  { hertz: 187, rings: 0.15, force: 0.6 },
  { hertz: 331, rings: 0.08, force: 0.35 },
];

/** How many times a second its feet come down as it sets off, and at their quickest. */
const FEET = { slow: 11, quick: 26 } as const;

/** The fewest and the most times they do in one dash, and the seconds it stops dead for after that, at ease and where it strains the most. */
const DASHES = { feet: [5, 11], freezes: [0.2, 0.05] } as const;

/** One foot after another: a few put out to feel about while it gasps, and all of them running while it strains. */
function feetOf(heave: Heave, own: Dice): Knock[] {
  const { from, to, gasps, strainsAt } = heave;
  const taps: Knock[] = [];
  const tap = (lands: number, hard: number): void => {
    const at = rollsUnder(own, String(taps.length));
    taps.push({
      lands: lands + 0.012 * at('late'),
      hard: hard * span(0.6, 1, at('hard')),
      pitched: span(0.86, 1.2, at('where')),
    });
  };
  const felt = 2 + Math.floor(3 * own('felt'));
  for (let nth = 0; nth < felt; nth += 1) {
    tap(from - gasps + (gasps * nth) / felt, 0.35);
  }
  const breaksOff = lerp(from, to, strainsAt);
  let t = from;
  for (let dash = 0; t < breaksOff; dash += 1) {
    const feet = span(...DASHES.feet, own(`dash/${String(dash)}`));
    for (let nth = 0; nth < feet && t < breaksOff; nth += 1) {
      const { strained } = strainOf(heave, t);
      tap(t, 0.5 + 0.5 * strained);
      t += 1 / lerp(FEET.slow, FEET.quick, strained);
    }
    t += lerp(...DASHES.freezes, strainOf(heave, t).strained);
  }
  return taps;
}

/** The box flung at the sheet where a heave is at its hardest, and the once or twice it lands again. */
const flingsOf = (
  { from, to, strainsAt }: Heave,
  own: Dice,
): readonly Knock[] =>
  [1, 0.5, 0.28]
    .slice(0, 2 + Math.floor(2 * own('again')))
    .map((hard, nth) => ({
      hard,
      lands: lerp(from, to, strainsAt) + nth * span(0.13, 0.19, own('bounces')),
      pitched: span(0.94, 1.08, own('box')) * (1 + 0.05 * nth),
    }));

/**
 * One that has never opened its mouth, its head tied up in a sack: six feet
 * running at the paper from the inside in quicker and quicker dashes, and the
 * whole box thrown after them; and through the sack, a hum as of somebody
 * lifting a wardrobe.
 */
export function sidelong(
  seed: number,
  seconds: number,
  rate: number,
): Rendering {
  const dice = rollsOf(seed);
  const own = rollsUnder(dice, 'sidelong');
  const random = noise(Math.floor(dice('noise') * 2 ** 32));
  const heaves = heavesOf(dice, seconds);
  const low = span(88, 132, own('low'));
  const each = heaves.map(
    (heave, nth) => [heave, rollsUnder(own, String(nth))] as const,
  );
  const feet = struck(
    FOOT,
    each.flatMap(([heave, its]) => feetOf(heave, its)),
  );
  const box = struck(
    BOX,
    each.flatMap(([heave, its]) => flingsOf(heave, its)),
  );

  const folded = folds(rate, random);
  const nose = cavity(rate, HUMMED.length);
  for (const [n, { hertz, width }] of HUMMED.entries()) {
    nose.tune(n, hertz, width);
  }
  const even = evened(rate);
  const drift = wander(3, random);
  const quick = share(30, rate);
  const strain = { beating: low, wild: 0, halved: 0, gusts: 0 };
  let nth = 0;
  let aimed = 0;
  let loud = 0;
  let muffles = 0;
  let through = 0;
  let beyond = 0;

  const steer = (t: number, tick: number): void => {
    feet.steer(t);
    box.steer(t);
    if (t >= (heaves[nth]?.to ?? Infinity)) {
      nth = Math.min(nth + 1, heaves.length - 1);
    }
    const heave = heaves[nth];
    if (heave === undefined) return;
    const { from, to, climbsBy, fallsBy, trembles } = heave;
    const x = (t - from) / (to - from);
    const { strained, after } = strainOf(heave, t);
    const semitones =
      0.8 * climbsBy * strained -
      0.4 * fallsBy * after +
      0.6 * strained * Math.sin(2 * Math.PI * trembles * t) +
      0.4 * drift(tick);
    strain.beating = low * 2 ** (semitones / 12);
    strain.wild = clamp01(0.45 * strained ** 2);
    strain.gusts = 0.02 + 0.06 * after;
    muffles = share(CLOTH.lets + CLOTH.strained * strained, rate);
    aimed =
      x < 0 || x > 1
        ? 0
        : smoothstep(0, 0.15, x) *
          (0.2 + 0.8 * strained) *
          (1 - smoothstep(0.7, 1, after)) *
          (1 - smoothstep(seconds - 0.05, seconds - 0.01, t));
  };

  return steered(seconds, rate, steer, (i) => {
    const t = i / rate;
    loud += (aimed - loud) * quick;
    const hummed = loud * even(nose.run(folded(strain)));
    through += (hummed - through) * muffles;
    beyond += (through - beyond) * muffles;
    return (
      LOUDEST * Math.tanh(0.14 * beyond + 2.5 * feet.at(t) + 2 * box.at(t))
    );
  });
}
