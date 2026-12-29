import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { noise, type Rendering, share } from '@/sound/shared/signal';

import { type Dice, diceOf, rollsUnder, span } from '../../speaking';
import { cavity, evened, folds, wander, type Wild } from '../../straining';
import { flawAt, FLAWS, type Told } from './flaws';
import { heavesOf } from './heaves';
import { othersIn, spellsOf } from './others';

/** How loud it is at its loudest. */
const LOUDEST = 0.62;

/** How often the throat is told anew what to do, in seconds. */
const TICK = 0.001;

/** The lowest note a cry can start from, in hertz. */
const LOW = 46;

/** What it takes itself for. */
type Guess = Wild & {
  /** Which of the `FLAWS` it has, and how much of what is heard is that. */
  flaw: number;
  flawed: number;
  /** How many times over the size of a person's its throat is. */
  wideness: number;
  /** The first two resonances of its mouth wide open, in hertz. */
  vowel: readonly [number, number];
};

/** The first guess and the `count` after it, no two in a row of one flaw. */
function guessesOf(dice: Dice, count: number): Guess[] {
  let flaw = Math.floor(FLAWS * dice('flaw'));
  return Array.from({ length: count + 1 }, (_, nth) => {
    const own = rollsUnder(dice, `guess/${String(nth)}`);
    if (nth > 0) flaw += 1 + Math.floor((FLAWS - 1) * own('flaw'));
    flaw %= FLAWS;
    return {
      flaw,
      flawed: span(0.25, 0.9, own('flawed')),
      wild: span(0.05, 0.75, own('wild')),
      wideness: 2 ** span(-0.75, 0.85, own('size')),
      vowel: [span(480, 980, own('open')), span(1050, 2500, own('front'))],
    };
  });
}

/** The resonances of a mouth held shut, in hertz; those over them are the throat's own, and the last the widths of all. */
const SHUT = [240, 1000] as const;
const THROAT = [2650, 3500, 4500] as const;
const WIDTHS = [90, 110, 150, 210, 280] as const;

/**
 * The cry of something shut in that has yet to settle what it is, `seconds`
 * long and made at `rate`: a gasp, then a heave against what holds it, the
 * mouth forced open as it strains, choked or giving out, and another from
 * higher up. It always comes out of a throat, but what size of one, how high
 * and what is wrong with it is rolled from `seed`, and over each heave turns
 * into something else; and at times there are more folds in it than a pair.
 */
export function undecided(
  seed: number,
  seconds: number,
  rate: number,
): Rendering {
  const dice = rollsUnder(diceOf(seed), 'undecided');
  const random = noise(Math.floor(dice('noise') * 2 ** 32));
  const heaves = heavesOf(dice, seconds);
  const guesses = guessesOf(dice, heaves.length);
  const flaws = guesses.map(({ flaw }) => flawAt(flaw, rate, random));

  const folded = folds(rate, random);
  const others = othersIn(spellsOf(dice, heaves), rate, random);
  const mouth = cavity(rate, WIDTHS.length);
  const even = evened(rate);
  const stray = wander(3, random);
  const drift = wander(2, random);
  const struggle = wander(3.5, random);
  const told: Told = { beating: LOW, wild: 0, strays: 0 };
  const samples = new Float32Array(Math.max(1, Math.round(seconds * rate)));
  const tick = Math.round(TICK * rate);
  /** Which heave it is at, whether only gasping for it, and how far it has turned from one guess to the next. */
  let nth = 0;
  let isGasping = true;
  let turned = 0;
  let aimed = 0;
  let loud = 0;
  let clear = 0;
  let muffled = 0;

  const shape = (opened: number, [from, to]: readonly [Guess, Guess]): void => {
    const wideness = from.wideness * (to.wideness / from.wideness) ** turned;
    for (const [n, width] of WIDTHS.entries()) {
      const shut = SHUT[n];
      const wide = lerp(from.vowel[n] ?? 0, to.vowel[n] ?? 0, turned);
      const hertz =
        shut === undefined
          ? (THROAT[n - SHUT.length] ?? 0)
          : lerp(shut, wide, opened) * (1 + 0.06 * told.strays);
      mouth.tune(n, hertz / wideness, width / Math.sqrt(wideness));
    }
    clear = share(500 + 7000 * opened ** 1.5, rate);
  };

  const steer = (t: number): void => {
    const last = heaves[nth];
    if (last !== undefined && t >= last.to) {
      nth = Math.min(nth + 1, heaves.length - 1);
    }
    const [heave, from, to] = [heaves[nth], guesses[nth], guesses[nth + 1]];
    if (heave === undefined || from === undefined || to === undefined) return;
    const { gasps, strainsAt, lets, lateness } = heave;
    const { startsOver, climbsBy, fallsBy, breaks, trembles, trembling } =
      heave;
    const since = t - heave.from;
    const lasts = heave.to - heave.from;
    told.strays = stray(TICK);
    others.steer(t, TICK);
    const x = since / lasts;
    isGasping = x < 0;
    turned = smoothstep(0.1, 0.95, x);
    if (isGasping) {
      const drawn = 1 + since / gasps;
      shape(0.3 + 0.3 * drawn, [from, to]);
      aimed = 0.14 * Math.sin(Math.PI * clamp01(drawn)) ** 0.7;
      return;
    }
    const after = clamp01((x - strainsAt) / ((1 - strainsAt) * lets));
    const strained = clamp01(x / strainsAt) ** lateness * (1 - after) ** 0.8;
    const effort = clamp01(strained * (1 + 0.22 * struggle(TICK)));
    const isBreaking = Math.abs(x - strainsAt * 0.94) * lasts < 0.045;
    const torn = lerp(from.wild, to.wild, turned);
    told.wild = clamp01(torn * (0.35 + 0.9 * effort));
    const semitones =
      startsOver +
      climbsBy * effort -
      fallsBy * after +
      trembling * effort * Math.sin(2 * Math.PI * trembles * t) +
      1.2 * drift(TICK) +
      (isBreaking ? breaks : 0);
    told.beating = LOW * 2 ** (semitones / 12);
    shape(smoothstep(0.05, 0.85, effort), [from, to]);
    aimed =
      smoothstep(0, 0.05, since) *
      (0.28 + 0.72 * effort) *
      (1 - smoothstep(0.7, 1, after)) *
      (1 - smoothstep(seconds - 0.03, seconds - 0.004, t));
  };

  /** The throat's next sample, before the mouth. */
  const voiced = (): number => {
    if (isGasping) return random();
    const { beating, wild, strays } = told;
    const halved = clamp01(strays * wild);
    const strain = { beating, wild, halved, gusts: 0.04 + 0.1 * wild };
    const flesh = others.with(folded(strain), strain);
    const flawed = (n: number): number =>
      lerp(flesh, flaws[n]?.(flesh, told) ?? 0, guesses[n]?.flawed ?? 0);
    if (turned <= 0) return flawed(nth);
    if (turned >= 1) return flawed(nth + 1);
    return lerp(flawed(nth), flawed(nth + 1), turned);
  };

  let done = 0;
  return {
    rate,
    samples,
    render: (count) => {
      const upTo = Math.min(samples.length, done + count);
      for (; done < upTo; done += 1) {
        if (done % tick === 0) steer(done / rate);
        muffled += (even(mouth.run(voiced())) - muffled) * clear;
        loud += (aimed - loud) * (300 / rate);
        samples[done] = LOUDEST * loud * Math.tanh(0.9 * muffled);
      }
      return done === samples.length;
    },
  };
}
