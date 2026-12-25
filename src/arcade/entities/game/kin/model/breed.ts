import { type Rolls, rollsOf } from '@/arcade/shared/rolls';

import {
  type Genome,
  invent,
  mended,
  optionsFor,
  PERILS,
  type Said,
  TWISTS,
} from '../../grammar';
import { ANCESTORS } from '../config/ancestors';
import { nearestTo } from './nearest';

/** A game and the number of the dice it was made with, which it is compiled with as well. */
export type Bred = { genome: Genome; number: string };

const KNOWN: readonly Genome[] = Object.values(ANCESTORS);

/** How many digits a game's own number has at most: it is read out, and typed. */
const LARGEST = 999_999;

/** The number of a game's dice, by the dice of whatever wants one. */
const numberFrom = (rolls: Rolls): string =>
  String(rolls.whole('number', 1, LARGEST));

/** What changes in a game when one thing does, each by how often. */
const CHANGES = [
  ['perils', 3],
  ['twists', 3],
  ['control', 2],
  ['chain', 2],
  ['plan', 1],
  ['aim', 1],
] as const satisfies ReadonlyArray<readonly [keyof Genome, number]>;

/** `genes` with one more among them, or another in a gene's place. */
function changed<T extends string>(
  genes: readonly T[],
  all: readonly T[],
  rolls: Rolls,
): T[] {
  const added = rolls.among(
    'added',
    all.filter((gene) => !genes.includes(gene)),
  );
  const isMore = genes.length === 0 || rolls.happens('more', 0.4);
  return isMore ? [...genes, added] : [...genes.slice(1), added];
}

/** `genome` with one thing in it another. */
function mutated(genome: Genome, rolls: Rolls, own: Rolls): Said {
  const part = rolls.weighed('part', CHANGES);
  const options = optionsFor(genome, own);
  const other = <T extends string>(all: readonly T[], now: T): T => {
    const others = all.filter((one) => one !== now);
    return others.length === 0 ? now : rolls.among('other', others);
  };
  switch (part) {
    case 'aim': {
      return { ...genome, aim: other(options.aim, genome.aim), chain: null };
    }
    case 'chain': {
      const { by } = optionsFor({ ...genome, chain: [] }, own);
      const [first] = genome.chain;
      return first === undefined
        ? { ...genome, chain: null }
        : { ...genome, chain: [other(by, first)] };
    }
    case 'perils': {
      return { ...genome, perils: changed(genome.perils, PERILS, rolls) };
    }
    case 'twists': {
      return { ...genome, twists: changed(genome.twists, TWISTS, rolls) };
    }
    case 'control': {
      return { ...genome, control: other(options.as, genome.control) };
    }
    case 'plan': {
      return { ...genome, plan: other(options.in, genome.plan) };
    }
    default: {
      throw new TypeError(`Not a part: ${String(part satisfies never)}`);
    }
  }
}

/** A known game, `steps` changes away from itself. */
function descendant(steps: number, rolls: Rolls): Bred | null {
  const number = numberFrom(rolls);
  const own = rollsOf(number);
  let genome = mended(rolls.among('parent', KNOWN), own);
  for (let step = 0; step < steps && genome !== null; step += 1) {
    genome = mended(
      mutated(genome, rolls.under(`step/${String(step)}`), own),
      own,
    );
  }
  return genome && { genome, number };
}

/** What one known game is about, among what another is up against. */
function crossed(rolls: Rolls): Bred | null {
  const number = numberFrom(rolls);
  const [one, other] = rolls.shuffled('parents', KNOWN);
  if (one === undefined || other === undefined) return null;
  const isPlaceTheirs = rolls.happens('place', 0.6);
  const { perils, twists, control } = other;
  const genome = mended(
    {
      ...one,
      perils,
      twists,
      control: rolls.happens('control', 0.6) ? control : one.control,
      plan: isPlaceTheirs ? other.plan : one.plan,
    },
    rollsOf(number),
  );
  return genome && { genome, number };
}

/** How many games made from nothing are looked at for one that is strange enough. */
const LOOKED = 12;

/** A game made from nothing, no more like any known one than `most`; the strangest found where none is. */
function stranger(most: number, rolls: Rolls): Bred | null {
  let strangest: (Bred & { likeness: number }) | null = null;
  for (let nth = 0; nth < LOOKED; nth += 1) {
    const number = numberFrom(rolls.under(`look/${String(nth)}`));
    const genome = invent(rollsOf(number));
    if (genome === null) continue;
    const { likeness } = nearestTo(genome);
    if (strangest === null || likeness < strangest.likeness) {
      strangest = { genome, number, likeness };
    }
    if (likeness <= most) break;
  }
  return strangest && { genome: strangest.genome, number: strangest.number };
}

/**
 * A game as far from the known ones as `strangeness` asks: at 0 one of them
 * but for its looks, then one with this and that in it changed, half way there
 * two of them in one, and at 1 one that owes them nothing. Null where the dice
 * ran into a corner; other dice may not.
 */
export function bred(strangeness: number, rolls: Rolls): Bred | null {
  const off = (rolls.share('off') - 0.5) * 0.2;
  const bent = Math.max(0, Math.min(1, strangeness + off));
  const way = rolls.weighed('way', [
    ['changed', Math.max(0, 1 - 1.6 * bent)],
    ['crossed', Math.max(0, 1 - 3 * Math.abs(bent - 0.5))],
    ['new', Math.max(0, 2 * bent - 0.8)],
  ] as const);
  const dice = rolls.under(way);
  switch (way) {
    case 'changed': {
      return descendant(Math.round(bent * 6), dice);
    }
    case 'crossed': {
      return crossed(dice);
    }
    case 'new': {
      return stranger(0.8 - 0.55 * bent, dice);
    }
    default: {
      throw new TypeError(`Not a way: ${String(way satisfies never)}`);
    }
  }
}
