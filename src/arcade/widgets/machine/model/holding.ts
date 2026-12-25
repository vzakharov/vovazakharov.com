import { pick } from '@/kernel/shared/lib/collections';

import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import {
  completeScript,
  type Design,
  type Designed,
  designsOf,
  everyAct,
  type Game,
  gameOf,
  type Genome,
  type Kin,
  nearestTo,
  readScript,
  spellScript,
  type Words,
} from '@/arcade/entities/game';
import {
  type Glyphs,
  type Look,
  lookOf,
  type Picture,
  pictureOf,
} from '@/arcade/features/picture';
import { type Sound, soundOf } from '@/arcade/features/sound';

import { sayingsOf } from './sayings';

/** One act of a game, and all that shows it and sounds it. */
export type Cast = {
  game: Game;
  picture: Picture;
  /** What is behind its doors; null where it has none. */
  inside: Cast | null;
  genome: Genome;
  design: Design;
  words: Words;
  sound: Sound;
};

/** A sentence's game: its first act, and what is the whole game's. */
export type Holding = Cast & {
  /** The sentence as the grammar spells it, what it left open filled in. */
  text: string;
  look: Look;
  /** The known game nearest to it. */
  kin: Kin;
  acts: readonly Cast[];
};

/** Why a sentence says no game: words nobody knows, or a gene where it does not fit. */
export type Trouble =
  | { unknown: readonly string[] }
  | { gene: string; fits: readonly string[] };

type Dressed = {
  dice: Rolls;
  glyphs: Glyphs | null;
  says: ReadonlyMap<Designed, Words>;
};

function castOf(designed: Designed, by: Dressed): Cast {
  const { genome, design, inside } = designed;
  const { dice, glyphs, says } = by;
  const words = says.get(designed);
  if (words === undefined) throw new Error('An act says nothing');
  // The same dice for every act, so that they are one machine's.
  const shown = { design, words, glyphs, rolls: dice.under('look') };
  const rolls = dice.under('sound');
  return {
    genome,
    ...pick(shown, 'design', 'words'),
    game: gameOf(design),
    picture: pictureOf(shown),
    sound: soundOf({ design, rolls, name: words.title }),
    inside: inside && castOf(inside, by),
  };
}

/**
 * What `text` says, made whole: the same sentence is the same machine wherever
 * it is said. `sayings` are its own, for whoever has had them made already.
 */
export function holdingOf(
  text: string,
  glyphs: Glyphs | null,
  sayings?: readonly Words[],
): Holding | Trouble {
  const reading = readScript(text);
  const { unknown, number } = reading;
  if (unknown.length > 0) return { unknown };
  const script = completeScript(reading);
  if ('gene' in script) return script;
  const designs = designsOf(script) ?? [];
  const said = sayings ?? sayingsOf(designs, number);
  const says = new Map(
    everyAct(designs).flatMap((act, nth) => {
      const words = said[nth];
      return words === undefined ? [] : [[act, words] as const];
    }),
  );
  const dice = rollsOf(number);
  const acts = designs.map((one) => castOf(one, { dice, glyphs, says }));
  const [first] = acts;
  if (first === undefined) return { gene: '', fits: [] };
  const { design, words, genome } = first;
  return {
    ...first,
    text: spellScript(script),
    look: lookOf({ design, words, glyphs, rolls: dice.under('look') }),
    kin: nearestTo(genome),
    acts,
  };
}
