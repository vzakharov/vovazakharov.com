import { type Rolls, rollsOf } from '@/arcade/shared/rolls';

import {
  type Act,
  behindDoor,
  diceInside,
  diceOfAct,
  spellScript,
} from '../../acts';
import { CRITIC_SEED, judge, SHORTEST, tune, type Verdict } from '../../critic';
import { compile, type Genome, mended } from '../../grammar';
import { bred } from '../../kin';

/** Which game a machine holds: a decimal number, and how far from any known game it is asked to be, from 0 to 1. */
export type Slot = { number: string; strangeness: number };

/** What a machine was found to hold: the sentence, and what the critic made of its acts and of what is behind their doors, in the order it has them. */
export type Found = { text: string; verdicts: readonly Verdict[] };

/**
 * The share of machines that are given a game only once the critic holds it to
 * be one. The rest hold whatever came up, and some of that can be won as well.
 */
const caredFor = (strangeness: number): number => 0.35 - 0.35 * strangeness;

/** How much harder than the dice have it a game nobody saw to is, at the most. */
const HARSHEST = 1.8;

/** How many throws an act after the first gets before the game does without it. */
const PATIENCE = 8;

/**
 * Whether a game nobody saw to is worth a coin: it may be past winning, but
 * neither wins by itself nor is over before anybody knows what it was.
 */
const isWorthACoin = ({ fault, best }: Verdict): boolean =>
  fault === null || (fault === 'hopeless' && best.ticks >= SHORTEST);

/** How a machine's games are thrown. */
type Throwing = { strangeness: number; isCaredFor: boolean };

/** An act that may stay, and what the critic made of it. */
type Settled = { act: Act; verdict: Verdict };

type SettleParams = Throwing & {
  /** The dice its numbers are thrown from, and those that say how hard it is. */
  own: Rolls;
  rolls: Rolls;
  isInside?: boolean;
};

/** `genome` with its difficulty set; null where it may not stay. */
function settled(
  genome: Genome,
  { strangeness, isCaredFor, own, rolls, isInside = false }: SettleParams,
): Settled | null {
  const playedAs = isInside ? behindDoor : undefined;
  if (isCaredFor) {
    const tuned = tune(genome, own, CRITIC_SEED, playedAs);
    if (tuned === null) return null;
    const { heat, verdict } = tuned;
    return verdict.fault === null
      ? { act: { genome, heat, inside: null }, verdict }
      : null;
  }
  const harsh = 1 + strangeness * (HARSHEST - 1) * rolls.share('harsh');
  const heat = Math.round(harsh * 100) / 100;
  const design = compile(genome, own, heat);
  if (design === null) return null;
  const verdict = judge(playedAs?.(design) ?? design, CRITIC_SEED);
  return isWorthACoin(verdict)
    ? { act: { genome, heat, inside: null }, verdict }
    : null;
}

/** `genome` with a door for each thing it is about; null where it is about nothing that could be one. */
function doored(genome: Genome, own: Rolls): Genome | null {
  const made = mended({ ...genome, chain: ['enter'] }, own);
  return made?.chain.includes('enter') === true ? made : null;
}

/** The game behind the doors of one whose dice are `own`. */
function behind(how: Throwing, own: Rolls, rolls: Rolls): Settled {
  const inside = diceInside(own);
  for (let nth = 0; ; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const made = bred(how.strangeness, dice);
    const genome = made && mended(made.genome, inside);
    const found =
      genome &&
      settled(genome, { ...how, own: inside, rolls: dice, isInside: true });
    if (found !== null) return found;
  }
}

/** The act that is `nth` of a game begun with `first`, steered as that one is; null where none turns up. */
function following(
  how: Throwing,
  first: Genome,
  own: Rolls,
  rolls: Rolls,
): Settled | null {
  const { control } = first;
  for (let nth = 0; nth < PATIENCE; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const made = bred(how.strangeness, dice);
    const genome = made && mended({ ...made.genome, control }, own);
    if (genome?.control !== control) continue;
    const found = settled(genome, { ...how, own, rolls: dice });
    if (found !== null) return found;
  }
  return null;
}

/** Whether a machine's game is one act, several, or one with others behind its doors. */
const shapeOf = (rolls: Rolls, strangeness: number) =>
  rolls.weighed('shape', [
    ['one', 1],
    ['several', 0.12],
    ['doors', 0.05 + 0.12 * strangeness],
  ] as const);

/** One throw of a machine's dice; null where nothing that may stay came of it. */
function thrown(
  how: Throwing,
  shape: ReturnType<typeof shapeOf>,
  rolls: Rolls,
): Found | null {
  const made = bred(how.strangeness, rolls);
  if (made === null) return null;
  const { number } = made;
  const own = rollsOf(number);
  const genome = shape === 'doors' ? doored(made.genome, own) : made.genome;
  const first = genome && settled(genome, { ...how, own, rolls });
  if (first === null) return null;
  const { act, verdict } = first;
  if (shape === 'doors') {
    const inside = behind(how, own, rolls.under('inside'));
    return {
      text: spellScript({
        number,
        acts: [{ ...act, inside: inside.act }],
      }),
      verdicts: [verdict, inside.verdict],
    };
  }
  const more = shape === 'several' ? rolls.whole('more', 1, 2) : 0;
  const rest = Array.from({ length: more }, (_, nth) => nth + 1).flatMap(
    (nth) => {
      const dice = rolls.under(`then/${String(nth)}`);
      return following(how, act.genome, diceOfAct(own, nth), dice) ?? [];
    },
  );
  return {
    text: spellScript({ number, acts: [act, ...rest.map((one) => one.act)] }),
    verdicts: [verdict, ...rest.map((one) => one.verdict)],
  };
}

/**
 * What the machine of `slot` holds. About two in three can be won where the
 * games are like the known ones, and fewer the stranger they are; `turnedDown`
 * hears of each that may not stay.
 */
export function findFor(
  { number, strangeness }: Slot,
  turnedDown?: () => void,
): Found {
  const rolls = rollsOf(number).under('slot');
  const isCaredFor = rolls.happens('care', caredFor(strangeness));
  const shape = shapeOf(rolls, strangeness);
  for (let nth = 0; ; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const found = thrown({ strangeness, isCaredFor }, shape, dice);
    if (found !== null) return found;
    turnedDown?.();
  }
}
