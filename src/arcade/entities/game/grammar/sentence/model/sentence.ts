import type { WithNumber } from '@/kernel/shared/typings';

import {
  type Control,
  CONTROLS,
  type Plan,
  PLANS,
  type WithHeat,
} from '../../../design';
import {
  type AimGene,
  AIMS,
  CHANGES,
  LAYS,
  type LinkGene,
  MOVES,
  type PerilGene,
  PERILS,
  type TwistGene,
  TWISTS,
} from '../../genes';
import type { Said } from './invent';

/**
 * A game as a person writes it down:
 *
 *     hunt by shoot against marchers and shooters as rail in open #7
 *
 * The aim, `by` what it comes about link by link, `against` what, `with` what
 * is odd about the place, `as` what the player steers, `in` what it is laid
 * out as; `#7` is the number its dice are thrown from, `heat 0.6` how hard it
 * is, 1 being as the dice have it.
 */
type Numbers = WithNumber & WithHeat;

/** What a sentence says, the words in it nobody knows apart. */
export type Reading = { said: Said } & Unread & Numbers;

/** The words of a text that nobody knows. */
export type Unread = { unknown: readonly string[] };

const LINKS: readonly LinkGene[] = [...CHANGES, ...MOVES, ...LAYS];

/** The genes by the word that comes before them, in the order a sentence has them. */
export const PARTS = {
  aim: AIMS,
  by: LINKS,
  against: PERILS,
  with: TWISTS,
  as: CONTROLS,
  in: PLANS,
} as const;
export type Part = keyof typeof PARTS;

const PART_NAMES = Object.keys(PARTS).filter((name): name is Part =>
  Object.hasOwn(PARTS, name),
);

/** Leaves a part to the dice, said in place of a gene. */
const ANYTHING = 'anything';

/** What a sentence may have between its words for the look of it. */
const FILLERS = new Set(['a', 'an', 'and', 'the', 'on', 'then']);

/** A blank that a sentence fills as it is read. */
type Notes = Record<Part, string[]> & { open: Set<Part> };

/** A word in any script, or a number. */
const WORDS = /[\p{L}\p{M}\p{Extended_Pictographic}]+|#?\d+(?:\.\d+)?/gu;

const isOf = <T extends string>(genes: readonly T[], word: string): word is T =>
  (genes as readonly string[]).includes(word);

/** The part `word` belongs to: the one it stands in, or else the first that has such a gene. */
const partOf = (word: string, here: Part): Part | undefined =>
  isOf<string>(PARTS[here], word)
    ? here
    : PART_NAMES.find((part) => isOf<string>(PARTS[part], word));

/** What the notes say of one part: null where it is the dice's. */
function many<T extends string>(
  genes: readonly T[],
  { open, ...notes }: Notes,
  part: Part,
): T[] | null {
  const words = notes[part].filter((word) => isOf(genes, word));
  return words.length === 0 && open.has(part) ? null : words;
}

/** Reads `text`, in any order and with any commas: a word says by itself which part it is of. */
export function readSentence(text: string): Reading {
  const notes: Notes = {
    aim: [],
    by: [],
    against: [],
    with: [],
    as: [],
    in: [],
    open: new Set(['aim', 'as', 'in']),
  };
  const words = text.toLowerCase().match(WORDS) ?? [];
  // Signs alone say something, though nobody knows what.
  const unknown = words.length === 0 && text.trim() !== '' ? [text.trim()] : [];
  let [number, heat, here, isHeat] = ['1', 1, 'aim' as Part, false];
  for (const word of words) {
    if (/^#?\d+$/.test(word) && !isHeat) {
      number = word.replace('#', '');
    } else if (isHeat && Number(word) > 0) {
      heat = Number(word);
      isHeat = false;
    } else if (word === 'heat') {
      isHeat = true;
    } else if (word === ANYTHING) {
      notes.open.add(here);
    } else if (isOf(PART_NAMES, word)) {
      here = word;
    } else if (!FILLERS.has(word)) {
      const part = partOf(word, here);
      if (part === undefined) unknown.push(word);
      else notes[part].push(word);
    }
  }
  const isBare = PART_NAMES.every((part) => notes[part].length === 0);
  if (isBare) for (const part of PART_NAMES) notes.open.add(part);
  return {
    said: {
      aim: many<AimGene>(AIMS, notes, 'aim')?.[0] ?? null,
      chain: many<LinkGene>(LINKS, notes, 'by'),
      perils: many<PerilGene>(PERILS, notes, 'against'),
      twists: many<TwistGene>(TWISTS, notes, 'with'),
      control: many<Control>(CONTROLS, notes, 'as')?.[0] ?? null,
      plan: many<Plan>(PLANS, notes, 'in')?.[0] ?? null,
    },
    unknown,
    number,
    heat,
  };
}

/** What a sentence ends with. */
type Ending = WithHeat & { number?: string };

/**
 * What is `said` written down the way `readSentence` reads it, what is not
 * left out; without a number it is one act of more.
 */
export function spell(
  { aim, chain, perils, twists, control, plan }: Said,
  { number, heat }: Ending,
): string {
  const listed = (before: Part, genes: readonly string[] | null): string[] => {
    if (genes === null) return [`${before} ${ANYTHING}`];
    return genes.length === 0 ? [] : [`${before} ${genes.join(' and ')}`];
  };
  return [
    aim ?? ANYTHING,
    ...(chain ?? []).map((gene) => `by ${gene}`),
    ...listed('against', perils),
    ...listed('with', twists),
    ...(control === null ? [] : [`as ${control}`]),
    ...(plan === null ? [] : [`in ${plan}`]),
    ...(number === undefined ? [] : [`#${number}`]),
    ...(heat === 1 ? [] : [`heat ${String(heat)}`]),
  ].join(' ');
}
