import { type Rolls, rollsOf } from '@/arcade/shared/rolls';

import { CRITIC_SEED, judge, SHORTEST, tune, type Verdict } from '../../critic';
import { compile, type Genome, spell } from '../../grammar';
import { bred } from '../../kin';

/** Which game a machine holds: a decimal number, and how far from any known game it is asked to be, from 0 to 1. */
export type Slot = { number: string; strangeness: number };

/** What a machine was found to hold: the sentence, and what the critic made of it. */
export type Found = { text: string; verdict: Verdict };

/**
 * The share of machines that are given a game only once the critic holds it to
 * be one. The rest hold whatever came up, and some of that can be won as well.
 */
const caredFor = (strangeness: number): number => 0.35 - 0.35 * strangeness;

/** How much harder than the dice have it a game nobody saw to is, at the most. */
const HARSHEST = 1.8;

/**
 * Whether a game nobody saw to is worth a coin: it may be past winning, but
 * neither wins by itself nor is over before anybody knows what it was.
 */
const isWorthACoin = ({ fault, best }: Verdict): boolean =>
  fault === null || (fault === 'hopeless' && best.ticks >= SHORTEST);

/** One throw of a machine's dice; null where nothing that may stay came of it. */
function thrown(
  strangeness: number,
  isCaredFor: boolean,
  rolls: Rolls,
): Found | null {
  const made = bred(strangeness, rolls);
  if (made === null) return null;
  const { genome, number } = made;
  const own = rollsOf(number);
  const said = (one: Genome, heat: number): string =>
    spell(one, { number, heat });
  if (isCaredFor) {
    const tuned = tune(genome, own, CRITIC_SEED);
    return tuned === null || tuned.verdict.fault !== null
      ? null
      : { text: said(genome, tuned.heat), verdict: tuned.verdict };
  }
  const harsh = 1 + strangeness * (HARSHEST - 1) * rolls.share('harsh');
  const heat = Math.round(harsh * 100) / 100;
  const design = compile(genome, own, heat);
  if (design === null) return null;
  const verdict = judge(design, CRITIC_SEED);
  return isWorthACoin(verdict) ? { text: said(genome, heat), verdict } : null;
}

/**
 * What the machine of `slot` holds. About two in three can be won where the
 * games are like the known ones, and fewer the stranger they are; `turnedDown`
 * hears of each that may not stay.
 */
export function findFor(
  { number, strangeness }: Slot,
  turnedDown: () => void = () => undefined,
): Found {
  const rolls = rollsOf(number).under('slot');
  const isCaredFor = rolls.happens('care', caredFor(strangeness));
  for (let nth = 0; ; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const found = thrown(strangeness, isCaredFor, dice);
    if (found !== null) return found;
    turnedDown();
  }
}
