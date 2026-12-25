import {
  complete,
  type Genome,
  type Options,
  optionsFor,
  type Said,
} from '@/arcade/entities/game';
import { rollsOf } from '@/arcade/shared/rolls';

import { GLOSSES } from './glosses';

/** A word that could be said, what it means, and the sentence it makes. */
type Choice = { name: string; hint: string; isHeld: boolean; makes: Said };

/** One place in a sentence and what could stand there. */
export type Row = { before: string; words: Choice[] };

/** `said` without what no longer fits in it, the dice filling what is missing. */
function mended(said: Said, number: string): Said {
  let now = said;
  for (let tries = 0; tries < 8; tries += 1) {
    const whole = complete(now, rollsOf(number));
    if ('aim' in whole) return whole;
    const { gene } = whole;
    const kept = <T extends string>(genes: readonly T[] | null): T[] =>
      (genes ?? []).filter((one) => one !== gene);
    now = {
      ...now,
      chain: kept(now.chain),
      perils: kept(now.perils),
      twists: kept(now.twists),
      control: now.control === gene ? null : now.control,
      plan: now.plan === gene ? null : now.plan,
    };
    if (gene === '') now = { ...now, control: null, plan: null };
  }
  return now;
}

const hintOf = (part: keyof typeof GLOSSES, name: string): string =>
  (GLOSSES[part] as Record<string, string>)[name] ?? '';

/** Every word that could be said in `genome`'s place, row by row as a sentence runs. */
export function choicesOf(genome: Genome, number: string): Row[] {
  const rolls = rollsOf(number);
  const options = optionsFor(genome, rolls);
  const { chain, perils, twists, control, plan } = genome;

  const row = (
    before: keyof Options,
    names: readonly string[],
    isHeld: (name: string) => boolean,
    makes: (name: string) => object,
  ): Row => ({
    before,
    words: names.map((name) => ({
      name,
      hint: hintOf(before, name),
      isHeld: isHeld(name),
      makes: mended({ ...genome, ...makes(name) }, number),
    })),
  });
  /** `genes` with `name` in them, or out where it was in. */
  const flipped = (genes: readonly string[], name: string): string[] =>
    genes.includes(name)
      ? genes.filter((one) => one !== name)
      : [...genes, name];

  const links = chain.map((gene, nth) =>
    row(
      'by',
      optionsFor({ ...genome, chain: chain.slice(0, nth + 1) }, rolls).by,
      (name) => name === gene,
      (name) => ({ chain: [...chain.slice(0, nth), name] }),
    ),
  );
  return [
    row(
      'aim',
      options.aim,
      (name) => name === genome.aim,
      (name) => ({ aim: name, chain: [] }),
    ),
    ...links,
    row(
      'against',
      [...new Set([...perils, ...options.against])],
      (name) => perils.some((one) => one === name),
      (name) => ({ perils: flipped(perils, name) }),
    ),
    row(
      'with',
      [...new Set([...twists, ...options.with])],
      (name) => twists.some((one) => one === name),
      (name) => ({ twists: flipped(twists, name) }),
    ),
    row(
      'as',
      options.as,
      (name) => name === control,
      (name) => ({ control: name }),
    ),
    row(
      'in',
      options.in,
      (name) => name === plan,
      (name) => ({ plan: name }),
    ),
  ];
}
