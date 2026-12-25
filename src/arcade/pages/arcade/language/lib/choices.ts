import type { Named } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';
import {
  type Genome,
  mended,
  optionsFor,
  type Part,
  type Said,
} from '@/arcade/entities/game';

import { GLOSSES } from '../config/glosses';

/** A word and what it means. */
export type Glossed = Named & { means: string };

/** A word that could be said, and the game it makes. */
export type Choice = Glossed & {
  isSaid: boolean;
  makes: Genome;
};

/** One place in a sentence and what could stand there. */
export type Row = { part: Part; words: readonly Choice[] };

const meaningOf = (part: Part, name: string): string =>
  (GLOSSES[part] as Readonly<Record<string, string>>)[name] ?? '';

/** Whether there is a game to be gone into in a game of `genome`. */
export const hasDoor = ({ chain }: Genome): boolean => chain.includes('enter');

/** `genes` with `name` in them, or out where it was in. */
const flipped = <T extends string>(genes: readonly T[], name: T): T[] =>
  genes.includes(name)
    ? genes.filter((gene) => gene !== name)
    : [...genes, name];

/** Every word that could be said in `genome`'s place, row by row as a sentence runs, `rolls` being its act's own. */
export function choicesOf(genome: Genome, rolls: Rolls): Row[] {
  const options = optionsFor(genome, rolls);
  const { aim, chain, perils, twists, control, plan } = genome;

  const row = <T extends string>(
    part: Part,
    names: readonly T[],
    said: readonly T[],
    change: (name: T) => Partial<Said>,
  ): Row => ({
    part,
    words: names.flatMap((name) => {
      const makes = mended({ ...genome, ...change(name) }, rolls);
      const word = {
        name,
        means: meaningOf(part, name),
        isSaid: said.includes(name),
      };
      return makes === null ? [] : [{ ...word, makes }];
    }),
  });

  const links = chain.map((gene, nth) => {
    const upTo = { ...genome, chain: chain.slice(0, nth + 1) };
    return row('by', optionsFor(upTo, rolls).by, [gene], (name) => ({
      chain: [...chain.slice(0, nth), name],
    }));
  });
  return [
    // A door stays where the new aim has a use for one, and so does what is behind it.
    row('aim', options.aim, [aim], (name) => ({
      aim: name,
      chain: hasDoor(genome) ? ['enter'] : [],
    })),
    ...links,
    row(
      'against',
      [...new Set([...perils, ...options.against])],
      perils,
      (name) => ({ perils: flipped(perils, name) }),
    ),
    row('with', [...new Set([...twists, ...options.with])], twists, (name) => ({
      twists: flipped(twists, name),
    })),
    row('as', options.as, [control], (name) => ({ control: name })),
    row('in', options.in, [plan], (name) => ({ plan: name })),
  ].filter(({ words }) => words.length > 0);
}
