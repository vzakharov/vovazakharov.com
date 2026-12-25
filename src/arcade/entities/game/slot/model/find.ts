import { pick } from '@/kernel/shared/lib/collections';
import type {
  Strange,
  Ticked,
  WithNumber,
  WithText,
} from '@/kernel/shared/typings';

import { type Rolls, rollsOf, type WithRolls } from '@/arcade/shared/rolls';
import type { Stepped } from '@/arcade/shared/steps';

import {
  type Act,
  behindDoor,
  diceInside,
  diceOfAct,
  doorsOf,
  spellScript,
} from '../../act';
import { CRITIC_SEED, judge, SHORTEST, tune, type Verdict } from '../../critic';
import { TICKS } from '../../design';
import { compile, type Genome, mended } from '../../grammar';
import { bred } from '../../kin';

/**
 * Which game a machine holds: a decimal number, and how far from any known game
 * it is asked to be, from 0 to 1.
 */
export type Slot = WithNumber & Strange;

type Judged = { verdicts: readonly Verdict[] };

/**
 * What a machine was found to hold: the sentence, and what the critic made of
 * its acts and of what is behind their doors, in the order it has them.
 */
export type Found = WithText & Judged;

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

/**
 * How long an act may take the expert, all that is behind its doors counted:
 * what makes doors too many is not how deep they go but how much there is to
 * win.
 */
const LONGEST_ACT = 240 * TICKS;

/** The least time a game behind a door is given; an act that leaves less for each of its doors has none. */
const LEAST_BEHIND = 12 * TICKS;

/** How a machine's games are thrown. */
type Throwing = Strange & { isCaredFor: boolean };

/**
 * An act that may stay, and what the critic made of it and of what is behind
 * its doors; `ticks` is how long all of it took the expert.
 */
type Settled = Judged & Ticked & { kept: Act };

type SettleParams = Throwing &
  WithRolls & {
    /** The dice its numbers are thrown from, `rolls` being those that say all else of it. */
    own: Rolls;
    isInside?: boolean;
    hasDoors?: boolean;
    /** How long it may take. */
    within?: number;
  };

/**
 * How likely an act is to have doors where nothing else says so: one behind a
 * door as well, and so on down.
 */
const doorsFor = (strangeness: number): number => 0.05 + 0.12 * strangeness;

const hasDoorsBy = (rolls: Rolls, { strangeness }: Throwing): boolean =>
  rolls.happens('doors', doorsFor(strangeness));

/** An act with nothing behind its doors, as `verdict` has it. */
function alone(genome: Genome, heat: number, verdict: Verdict): Settled {
  const { ticks } = verdict.best;
  const act = { genome, heat, inside: null };
  return { kept: act, verdicts: [verdict], ticks };
}

/** `genome` with its difficulty set, and nothing behind its doors yet; null where it may not stay. */
function* settledAlone(
  genome: Genome,
  { strangeness, isCaredFor, own, rolls, isInside = false }: SettleParams,
): Stepped<Settled | null> {
  const playedAs = isInside ? behindDoor : undefined;
  if (isCaredFor) {
    const tuned = yield* tune(genome, own, CRITIC_SEED, playedAs);
    if (tuned === null) return null;
    const { heat, verdict } = tuned;
    return verdict.fault === null ? alone(genome, heat, verdict) : null;
  }
  const harsh = 1 + strangeness * (HARSHEST - 1) * rolls.share('harsh');
  const heat = Math.round(harsh * 100) / 100;
  const design = compile(genome, own, heat);
  if (design === null) return null;
  const played = playedAs?.(design) ?? design;
  const verdict = yield* judge(played, CRITIC_SEED);
  return isWorthACoin(verdict) ? alone(genome, heat, verdict) : null;
}

/** `genome` with a door for each thing it is about; null where it is about nothing that could be one. */
function doored(genome: Genome, own: Rolls): Genome | null {
  const made = mended({ ...genome, chain: ['enter'] }, own);
  return made?.chain.includes('enter') === true ? made : null;
}

/** `genome` as an act, with a game behind its doors where it is to have them; null where it may not stay. */
function* settled(genome: Genome, how: SettleParams): Stepped<Settled | null> {
  const { own, rolls, hasDoors = false, within = LONGEST_ACT } = how;
  const said = hasDoors ? doored(genome, own) : genome;
  const street = said && (yield* settledAlone(said, how));
  if (street === null || street.ticks > within) return null;
  if (!hasDoors) return street;
  const { kept, verdicts, ticks } = street;
  const design = compile(kept.genome, own, kept.heat);
  if (design === null) return null;
  const doors = doorsOf(design);
  const each = (within - ticks) / doors;
  if (each < LEAST_BEHIND) return null;
  const beyond = { ...how, within: each };
  const inside = yield* behind(beyond, own, rolls.under('inside'));
  return {
    kept: { ...kept, inside: inside.kept },
    verdicts: [...verdicts, ...inside.verdicts],
    ticks: ticks + doors * inside.ticks,
  };
}

/** The game behind the doors of one whose dice are `own`. */
function* behind(
  how: Throwing & { within: number },
  own: Rolls,
  rolls: Rolls,
): Stepped<Settled> {
  const inside = diceInside(own);
  for (let nth = 0; ; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const made = bred(how.strangeness, dice);
    const genome = made && mended(made.genome, inside);
    const found =
      genome &&
      (yield* settled(genome, {
        ...pick(how, 'strangeness', 'isCaredFor', 'within'),
        own: inside,
        rolls: dice,
        isInside: true,
        hasDoors: hasDoorsBy(dice, how),
      }));
    if (found !== null) return found;
  }
}

/** The act that is `nth` of a game begun with `first`, steered as that one is; null where none turns up. */
function* following(
  how: Throwing,
  first: Genome,
  own: Rolls,
  rolls: Rolls,
): Stepped<Settled | null> {
  const { control } = first;
  for (let nth = 0; nth < PATIENCE; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const made = bred(how.strangeness, dice);
    const genome = made && mended({ ...made.genome, control }, own);
    if (genome?.control !== control) continue;
    const hasDoors = hasDoorsBy(dice, how);
    const by = { ...how, own, rolls: dice, hasDoors };
    const found = yield* settled(genome, by);
    if (found !== null) return found;
  }
  return null;
}

/** What is settled of a machine before its game is thrown: how many acts, and whether the first has doors. */
type Shape = { further: number; hasDoors: boolean };

/** The share of machines whose game has more acts than one. */
const SEVERAL = 0.12;

function shapeOf(rolls: Rolls, how: Throwing): Shape {
  const isSeveral = rolls.happens('several', SEVERAL);
  return {
    further: isSeveral ? rolls.whole('more', 1, 2) : 0,
    hasDoors: hasDoorsBy(rolls, how),
  };
}

/**
 * How many sixes of digits the game of a machine with `number` has in its own:
 * as many as leave a thousand of them for every machine, so that no two are
 * alike in every word by chance.
 */
const sixesFor = (number: string): number => Math.ceil((number.length + 3) / 6);

/** One throw of a machine's dice; null where nothing that may stay came of it. */
function* thrown(
  how: Throwing,
  { further, hasDoors }: Shape,
  rolls: Rolls,
  sixes: number,
): Stepped<Found | null> {
  const made = bred(how.strangeness, rolls, sixes);
  if (made === null) return null;
  const { number } = made;
  const own = rollsOf(number);
  const by = { ...how, own, rolls, hasDoors };
  const first = yield* settled(made.genome, by);
  if (first === null) return null;
  const { genome } = first.kept;
  const all = [first];
  for (let nth = 1; nth <= further; nth += 1) {
    const dice = rolls.under(`then/${String(nth)}`);
    const next = yield* following(how, genome, diceOfAct(own, nth), dice);
    if (next !== null) all.push(next);
  }
  return {
    text: spellScript({ number, acts: all.map(({ kept }) => kept) }),
    verdicts: all.flatMap(({ verdicts }) => verdicts),
  };
}

/**
 * What the machine of `slot` holds, looked for a move of a round to a step. About
 * two in three can be won where the games are like the known ones, and fewer the
 * stranger they are; `turnedDown` hears of each that may not stay.
 */
export function* findFor(
  { number, strangeness }: Slot,
  turnedDown?: () => void,
): Stepped<Found> {
  const rolls = rollsOf(number).under('slot');
  const isCaredFor = rolls.happens('care', caredFor(strangeness));
  const how = { strangeness, isCaredFor };
  const shape = shapeOf(rolls, how);
  const sixes = sixesFor(number);
  for (let nth = 0; ; nth += 1) {
    const dice = rolls.under(`throw/${String(nth)}`);
    const found = yield* thrown(how, shape, dice, sixes);
    if (found !== null) return found;
    turnedDown?.();
  }
}
