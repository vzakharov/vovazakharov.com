import type { Stamped } from '@/kernel/shared/typings';

import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { type Rendering, share } from '@/sound/shared/signal';

import { rollsUnder, span } from '../../speaking';
import {
  cavity,
  cleared,
  evened,
  folds,
  noiseOf,
  steered,
  wander,
} from '../../straining';
import { heaveOn, heavesOf, rollsOf, strainOf } from '../../undecided';

const LOUDEST = 0.55;

/** The resonances of a fish's head in hertz, its mouth shut and wide open, and how wide each is. */
const HEAD = [
  { shut: 250, open: 430, width: 90 },
  { shut: 720, open: 980, width: 130 },
  { shut: 2100, open: 2450, width: 260 },
] as const;

/** A bubble of its breath: when it is let go, its note in hertz, and how loud it is. */
type Bubble = Stamped & Record<'hertz' | 'force', number>;

/** Seconds most of a bubble is gone in, and how much higher it ends, as a share of its note a second. */
const DIES = 0.045;
const RISES = 5;

/** `bubbles` as they sound at second `t`. */
function bubbling(bubbles: readonly Bubble[], t: number): number {
  let sum = 0;
  for (const { at, hertz, force } of bubbles) {
    const since = t - at;
    if (since < 0 || since > 7 * DIES) continue;
    const cycles = hertz * since * (1 + (RISES / 2) * since);
    const opens = 1 - Math.exp(-since / 0.005);
    sum +=
      force * opens * Math.exp(-since / DIES) * Math.sin(2 * Math.PI * cycles);
  }
  return sum;
}

/**
 * A fish shut in paper with no more water than is in its shoes: a low glum moan
 * to every heave, through lips it will not open, until its breath gets out past
 * them in bubbles, the more of them and the higher the harder it strains, and
 * in between a gulp or two to have that back.
 */
export function fishInShoes(
  seed: number,
  seconds: number,
  rate: number,
): Rendering {
  const dice = rollsOf(seed);
  const own = rollsUnder(dice, 'fish-in-shoes');
  const random = noiseOf(dice);
  const heaves = heavesOf(dice, seconds);
  const low = span(150, 190, own('low'));
  const bubbles = heaves.flatMap(({ from, to, gasps, strainsAt }, nth) => {
    const at = rollsUnder(own, `bubbles/${String(nth)}`);
    const lasts = to - from;
    const count = Math.ceil(span(13, 18, at('count')) * lasts);
    const note = span(330, 470, at('note'));
    return [
      // Two swallows, each a big bubble going the other way.
      ...[0, 1].map(
        (gulp): Bubble => ({
          at: from - gasps + 0.16 * gulp,
          hertz: note * (0.62 - 0.12 * gulp),
          force: 0.16,
        }),
      ),
      ...Array.from({ length: count }, (_, bubble): Bubble => {
        const when = (bubble + at(`${String(bubble)}/late`)) / count;
        const hard = 1 - Math.min(1, Math.abs(when - strainsAt) / 0.45);
        const pitched = span(0.8, 1.5, at(`${String(bubble)}/pitched`));
        return {
          at: from + lasts * when,
          hertz: note * pitched * (1 + 0.7 * hard),
          force: 0.06 + 0.5 * hard * span(0.6, 1, at(`${String(bubble)}/big`)),
        };
      }),
    ];
  });

  const folded = folds(rate, random);
  const head = cavity(rate, HEAD.length);
  const clear = cleared(rate);
  const even = evened(rate);
  const drift = wander(3, random);
  const quick = share(30, rate);
  const strain = { beating: low, wild: 0, halved: 0, gusts: 0 };
  let aimed = 0;
  let loud = 0;

  const steer = (t: number, tick: number): void => {
    const heave = heaves[heaveOn(heaves, t)];
    if (heave === undefined) return;
    const x = (t - heave.from) / (heave.to - heave.from);
    const { strained, after } = strainOf(heave, t);
    // Its lips give a little each time a bubble gets past them.
    const gives = clamp01(
      0.5 * strained + 1.2 * Math.abs(bubbling(bubbles, t)),
    );
    for (const [n, { shut, open, width }] of HEAD.entries()) {
      head.tune(n, lerp(shut, open, gives) * (1 + 0.02 * drift(tick)), width);
    }
    const semitones =
      // Up against the paper by less than it means to, and far down from it.
      0.3 * heave.climbsBy * strained ** 0.8 -
      (2 + 0.5 * heave.fallsBy) * after ** 1.2 +
      0.3 * drift(0);
    strain.beating = low * 2 ** (semitones / 12);
    strain.wild = clamp01(0.3 * strained ** 3);
    strain.halved = 0;
    strain.gusts = 0.02 + 0.05 * strained;
    aimed =
      x < 0 || x > 1
        ? 0
        : smoothstep(0, 0.16, x) *
          (0.3 + 0.7 * strained ** 0.7) *
          (1 - smoothstep(0.7, 1, after)) *
          (1 - smoothstep(seconds - 0.05, seconds - 0.01, t));
  };

  return steered(seconds, rate, steer, (i) => {
    loud += (aimed - loud) * quick;
    const t = i / rate;
    const burst = bubbling(bubbles, t);
    // What breath a bubble takes is not there to moan with.
    const moaned =
      loud *
      (1 - 0.6 * clamp01(2 * Math.abs(burst))) *
      even(clear(head.run(folded(strain))));
    const ends = 1 - smoothstep(seconds - 0.05, seconds - 0.01, t);
    return LOUDEST * Math.tanh(0.5 * moaned + 2.2 * ends * burst);
  });
}
