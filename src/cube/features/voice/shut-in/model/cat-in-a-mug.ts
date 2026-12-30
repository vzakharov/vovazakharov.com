import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { bandpass, noise, type Rendering, share } from '@/sound/shared/signal';

import { rollsUnder, span } from '../../speaking';
import {
  cavity,
  cleared,
  evened,
  folds,
  steered,
  wander,
} from '../../straining';
import { heavesOf, rollsOf, strainOf } from '../../undecided';

const LOUDEST = 0.55;

/** The five resonances of a cat's throat in hertz, its mouth shut, wide open and closing on the `ow`, and how wide each is. */
const THROAT = [
  { shut: 620, open: 1350, closing: 760, width: 150 },
  { shut: 2900, open: 2350, closing: 1450, width: 190 },
  { shut: 4300, open: 4500, closing: 4200, width: 260 },
  { shut: 6200, open: 6400, closing: 6100, width: 340 },
] as const;

/** What the inside of the mug answers with, in hertz, how narrowly, and how loud. */
const MUG = [
  { hertz: 410, width: 26, force: 1.5 },
  { hertz: 1190, width: 30, force: 1.1 },
  { hertz: 2060, width: 42, force: 0.8 },
] as const;

/** Fired clay struck with a claw: its notes, in hertz, how long each rings and how loud. */
const CLAY = [
  { hertz: 1710, rings: 0.3, force: 0.5 },
  { hertz: 3940, rings: 0.17, force: 0.35 },
  { hertz: 6650, rings: 0.09, force: 0.22 },
] as const;

type Knock = { lands: number; hard: number; pitched: number };

/** A knock `since` seconds after it landed. */
const knocked = ({ hard, pitched }: Knock, since: number): number =>
  CLAY.reduce(
    (sum, { hertz, rings, force }) =>
      sum +
      force *
        Math.sin(2 * Math.PI * hertz * pitched * since) *
        Math.exp((-6.9 * since) / rings),
    0,
  ) * hard;

/**
 * A cat shut in a mug, that shut in paper: a long mew to every heave, hoarse
 * where it strains the most, the clay round it ringing along, and in between a
 * claw or two at the rim.
 */
export function catInAMug(
  seed: number,
  seconds: number,
  rate: number,
): Rendering {
  const dice = rollsOf(seed);
  const own = rollsUnder(dice, 'cat-in-a-mug');
  const random = noise(Math.floor(dice('noise') * 2 ** 32));
  const heaves = heavesOf(dice, seconds);
  const low = span(400, 540, own('low'));
  const knocks = heaves.flatMap(({ from, to, gasps, strainsAt }, nth) => {
    const at = rollsUnder(own, `knocks/${String(nth)}`);
    const taps = 1 + Math.floor(3 * at('count'));
    return [
      ...Array.from(
        { length: taps },
        (_, tap): Knock => ({
          lands: from - gasps + (0.13 + 0.03 * at(`${String(tap)}/late`)) * tap,
          hard: span(0.3, 0.75, at(`${String(tap)}/hard`)),
          pitched: span(0.97, 1.03, at(`${String(tap)}/where`)),
        }),
      ),
      // It gives the rim one with its head where it pushes hardest.
      { lands: from + (to - from) * strainsAt, hard: 1, pitched: 0.62 },
    ];
  });

  const folded = folds(rate, random);
  const throat = cavity(rate, THROAT.length);
  const clear = cleared(rate);
  const even = evened(rate);
  const drift = wander(4, random);
  const inside = MUG.map(({ hertz, width, force }) => {
    const { tune, run } = bandpass(rate);
    tune(hertz, width);
    return { run, force };
  });
  const quick = share(45, rate);
  const strain = { beating: low, wild: 0, halved: 0, gusts: 0 };
  let nth = 0;
  let aimed = 0;
  let loud = 0;
  let sounding: Knock[] = [];

  const steer = (t: number, tick: number): void => {
    sounding = knocks.filter(({ lands }) => t >= lands && t < lands + 0.4);
    const last = heaves[nth];
    if (last !== undefined && t >= last.to) {
      nth = Math.min(nth + 1, heaves.length - 1);
    }
    const heave = heaves[nth];
    if (heave === undefined) return;
    const x = (t - heave.from) / (heave.to - heave.from);
    const { strained, after } = strainOf(heave, t);
    const opened = smoothstep(0.06, 0.4, x);
    for (const [n, { shut, open, closing, width }] of THROAT.entries()) {
      const wide = lerp(lerp(shut, open, opened), closing, after ** 1.3);
      throat.tune(n, wide * (1 + 0.02 * drift(tick)), width);
    }
    const { climbsBy, fallsBy, trembles } = heave;
    const semitones =
      // Up into the mew, over the top of it, and a longer way down.
      0.55 * climbsBy * strained ** 0.7 -
      (3 + 0.45 * fallsBy) * after ** 1.4 -
      3 * (1 - smoothstep(0, 0.12, x)) +
      0.5 * strained * Math.sin(2 * Math.PI * trembles * t) +
      0.35 * drift(0);
    strain.beating = low * 2 ** (semitones / 12);
    strain.wild = clamp01(0.62 * strained ** 3);
    strain.halved = 0.5 * strain.wild;
    strain.gusts = 0.03 + 0.1 * strained;
    aimed =
      x < 0 || x > 1
        ? 0
        : smoothstep(0, 0.09, x) *
          (0.35 + 0.65 * strained ** 0.6) *
          (1 - smoothstep(0.75, 1, after)) *
          (1 - smoothstep(seconds - 0.05, seconds - 0.01, t));
  };

  return steered(seconds, rate, steer, (i) => {
    loud += (aimed - loud) * quick;
    const mewed = loud * even(clear(throat.run(folded(strain))));
    let rung = 0;
    for (const { run, force } of inside) rung += force * run(mewed);
    let clay = 0;
    for (const knock of sounding)
      clay += knocked(knock, i / rate - knock.lands);
    return LOUDEST * Math.tanh(0.55 * mewed + 0.8 * rung + 0.55 * clay);
  });
}
