import type { Named } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';

import type { Control, Plan } from '../../../design';
import { linksFor, startOn, type Writing } from '../../compile';
import type { Draft } from '../../draft';
import { chooseSetting, settingsOf } from '../../finish';
import {
  AIMS,
  type Genome,
  type LinkGene,
  type PerilGene,
  PERILS,
  type TwistGene,
  TWISTS,
} from '../../genes';
import { AIM_WEIGHTS, LINK_WEIGHTS } from '../config/weights';

/** The most links a game's chain has: past it nobody could tell what does what. */
const LONGEST = 4;

/** As much of a genome as somebody has said; null for what the dice are to say. */
export type Said = { [Part in keyof Genome]: Genome[Part] | null };

export const NOTHING_SAID: Said = {
  aim: null,
  chain: null,
  perils: null,
  twists: null,
  control: null,
  plan: null,
};

/**
 * A gene said where it does not fit, and those that would; an empty `gene`
 * where the game stops short of one.
 */
export type Misfit = { gene: string; fits: readonly string[] };

/** The genes a part of the genome holds, how likely each number of them is, and how one is written. */
type Lot<T extends string> = Named & {
  genes: readonly T[];
  counts: ReadonlyArray<readonly [number, number]>;
  write: (gene: T) => boolean;
};

/** Writes `said`, or where nothing was, as many of the lot as the dice say and as fit. */
function writeLot<T extends string>(
  { name, genes, counts, write }: Lot<T>,
  said: readonly T[] | null,
  dice: Rolls,
  fitting: () => readonly T[],
): T[] | Misfit {
  if (said !== null) {
    const misfit = said.find((gene) => !write(gene));
    return misfit === undefined ? [...said] : { gene: misfit, fits: fitting() };
  }
  const count = dice.weighed(name, counts);
  const written: T[] = [];
  for (const gene of dice.under(name).shuffled('order', genes)) {
    if (written.length >= count) break;
    if (write(gene)) written.push(gene);
  }
  return written;
}

/** Writes the links `said`, and then what the dice add until nothing more is asked. */
function writeChain(
  { draft, link }: Writing,
  said: readonly LinkGene[],
  dice: Rolls,
): LinkGene[] | Misfit {
  const chain: LinkGene[] = [];
  while (draft.need.need !== 'nothing') {
    const fits = linksFor(draft);
    const next = said[chain.length];
    if (next !== undefined && !fits.includes(next)) return { gene: next, fits };
    if (fits.length === 0 || chain.length >= LONGEST) return { gene: '', fits };
    const gene =
      next ??
      dice.weighed(
        `link/${String(chain.length)}`,
        fits.map((one) => [one, LINK_WEIGHTS[one]] as const),
      );
    if (!link(gene)) return { gene, fits };
    chain.push(gene);
  }
  const extra = said[chain.length];
  return extra === undefined ? chain : { gene: extra, fits: [] };
}

/** The control and the plan as said, or by the dice among those that go with what was. */
function settle(
  draft: Draft,
  { control, plan }: Said,
  dice: Rolls,
): readonly [Control, Plan] | Misfit {
  const all = settingsOf(draft);
  const controls = [...new Set(all.map(([one]) => one))];
  if (control !== null && !controls.includes(control)) {
    return { gene: control, fits: controls };
  }
  const open = all.filter(([one]) => control === null || one === control);
  const plans = [...new Set(open.map(([, one]) => one))];
  if (plan !== null && !plans.includes(plan)) {
    return { gene: plan, fits: plans };
  }
  const setting = chooseSetting(
    open.filter(([, one]) => plan === null || one === plan),
    dice,
  );
  return setting ?? { gene: '', fits: [] };
}

const isMisfit = (one: object): one is Misfit => 'gene' in one;

/**
 * `said` made into a whole game, the dice saying the rest; or the first thing
 * in it that cannot be.
 *
 * Whoever compiles the genome does it with the same `rolls`.
 */
export function complete(said: Said, rolls: Rolls): Genome | Misfit {
  const dice = rolls.under('genome');
  const aim =
    said.aim ??
    dice.weighed(
      'aim',
      AIMS.map((gene) => [gene, AIM_WEIGHTS[gene]] as const),
    );
  const writing = startOn(aim, rolls, 1);
  const { draft, peril, twist, isFitting } = writing;
  const chain = writeChain(writing, said.chain ?? [], dice);
  if (isMisfit(chain)) return chain;
  const isPerilous = draft.rules.some(({ why }) => why === 'peril');
  const perils = writeLot<PerilGene>(
    {
      name: 'perils',
      genes: PERILS,
      counts: [
        [0, isPerilous ? 1 : 0],
        [1, 1],
        [2, 1],
      ],
      write: peril,
    },
    said.perils,
    dice,
    () => PERILS.filter((gene) => isFitting.peril(gene)),
  );
  if (isMisfit(perils)) return perils;
  const twists = writeLot<TwistGene>(
    {
      name: 'twists',
      genes: TWISTS,
      counts: [
        [0, 1],
        [1, 3],
        [2, 1.5],
      ],
      write: twist,
    },
    said.twists,
    dice,
    () => TWISTS.filter((gene) => isFitting.twist(gene)),
  );
  if (isMisfit(twists)) return twists;
  const setting = settle(draft, said, dice);
  if (isMisfit(setting)) return setting;
  const [control, plan] = setting;
  return { aim, chain, perils, twists, control, plan };
}

/**
 * A game nobody has thought of: an aim, then back from it link by link to
 * something a hand can do, then what stands against it and what is odd about
 * the place. Null where the dice ran into a corner; other dice may not.
 */
export function invent(rolls: Rolls): Genome | null {
  const genome = complete(NOTHING_SAID, rolls);
  return isMisfit(genome) ? null : genome;
}
