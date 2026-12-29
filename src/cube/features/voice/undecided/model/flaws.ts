import { share } from '@/sound/shared/signal';

import { span, wholeBetween } from '../../speaking';
import { type Beating, folds, wander } from '../../straining';

/** What a throat is put to, at one instant. */
export type Told = Beating & {
  /** A slow stray number within ±1, for whatever else is to vary. */
  strays: number;
};

/**
 * What is wrong with a throat: makes of `flesh`, the sample a sound one gives,
 * one that no throat should, about as loud.
 */
type Flaw = (flesh: number, told: Told) => number;

/** What a flaw is made with: the sample rate, and numbers within ±1. */
type Making = readonly [rate: number, random: () => number];

/** Metal in it: a tone it beats against, in no tune with it. */
function metal(...[rate, random]: Making): Flaw {
  const off = span(1.2, 2.7, Math.abs(random()));
  let phase = 0;
  return (flesh, { beating, strays }) => {
    phase = (phase + (beating * (off + 0.2 * strays)) / rate) % 1;
    return 1.5 * flesh * Math.sin(2 * Math.PI * phase);
  };
}

/** Water in it, bubbling through. */
function drowned(...[rate, random]: Making): Flaw {
  const swells = wander(span(14, 30, Math.abs(random())), random);
  const [opens, shuts] = [share(90, rate), share(45, rate)];
  let open = 0;
  return (flesh) => {
    const isOpen = swells(1 / rate) > 0;
    open += isOpen ? (1 - open) * opens : (0.08 - open) * shuts;
    return 1.3 * open * flesh;
  };
}

/** Something far larger under it, that beats several times slower. */
function under(...[rate, random]: Making): Flaw {
  const folded = folds(rate, random);
  const slower = wholeBetween(3, 5, Math.abs(random()));
  return (flesh, { beating, wild }) => {
    const slow = Math.max(19, beating / slower);
    const strain = { beating: slow, wild: 0.3 + 0.5 * wild };
    return 0.35 * flesh + folded({ ...strain, halved: 0, gusts: 0.05 });
  };
}

/** Hardly a voice yet, only the air of one. */
const hollow =
  (...[, random]: Making): Flaw =>
  (flesh) =>
    0.3 * flesh + 0.8 * random();

const ALL = [metal, drowned, under, hollow] as const;

/** How many flaws there are. */
export const FLAWS = ALL.length;

/** The flaw numbered `n`, made at `rate` with `random`. */
export const flawAt = (n: number, ...making: Making): Flaw =>
  (ALL[n] ?? hollow)(...making);
