import type { Rolls } from '@/arcade/shared/rolls';

import {
  AIMS,
  type Genome,
  type LinkGene,
  type PerilGene,
  PERILS,
  type TwistGene,
  TWISTS,
} from '../config/genes';
import { AIM_WEIGHTS, LINK_WEIGHTS } from '../config/weights';
import { linksFor, startOn } from './compile';
import { chooseSetting } from './finish';

/** The most links a game's chain has: past it nobody could tell what does what. */
const LONGEST = 4;

/**
 * Has as many of `genes` written, in an order of their own, as `count` says
 * and as fit.
 */
function some<T extends string>(
  genes: readonly T[],
  count: number,
  isWritten: (gene: T) => boolean,
  rolls: Rolls,
): T[] {
  const written: T[] = [];
  for (const gene of rolls.shuffled('order', genes)) {
    if (written.length >= count) break;
    if (isWritten(gene)) written.push(gene);
  }
  return written;
}

/**
 * A game nobody has thought of: an aim, then back from it link by link to
 * something a hand can do, then what stands against it and what is odd about
 * the place. Null where the dice ran into a corner; other dice may not.
 *
 * Whoever compiles the genome does it with the same `rolls`.
 */
export function invent(rolls: Rolls): Genome | null {
  const dice = rolls.under('genome');
  const aim = dice.weighed(
    'aim',
    AIMS.map((gene) => [gene, AIM_WEIGHTS[gene]] as const),
  );
  const { draft, link, peril, twist } = startOn(aim, rolls, 1);
  const chain: LinkGene[] = [];
  while (draft.need.need !== 'nothing') {
    const fitting = linksFor(draft);
    if (fitting.length === 0 || chain.length >= LONGEST) return null;
    const gene = dice.weighed(
      `link/${String(chain.length)}`,
      fitting.map((one) => [one, LINK_WEIGHTS[one]] as const),
    );
    if (!link(gene)) return null;
    chain.push(gene);
  }
  const isPerilous = draft.rules.some(({ why }) => why === 'peril');
  const perils = some<PerilGene>(
    PERILS,
    dice.whole('perils', isPerilous ? 0 : 1, 2),
    peril,
    dice.under('perils'),
  );
  const twists = some<TwistGene>(
    TWISTS,
    dice.weighed('twists', [
      [0, 1],
      [1, 3],
      [2, 1.5],
    ]),
    twist,
    dice.under('twists'),
  );
  const setting = chooseSetting(draft, dice);
  if (setting === null) return null;
  const [control, plan] = setting;
  return { aim, chain, perils, twists, control, plan };
}
