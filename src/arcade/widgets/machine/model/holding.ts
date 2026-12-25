import { pick } from '@/kernel/shared/lib/collections';

import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import {
  completeScript,
  type Design,
  type Designed,
  designsOf,
  type Game,
  gameOf,
  type Genome,
  type Kin,
  nearestTo,
  readScript,
  spellScript,
  type Words,
  wordsOf,
} from '@/arcade/entities/game';
import {
  type Glyphs,
  type Look,
  lookOf,
  type Picture,
  pictureOf,
} from '@/arcade/features/picture';
import { type Sound, soundOf } from '@/arcade/features/sound';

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

type Dressed = { dice: Rolls; glyphs: Glyphs | null };

/** What an act's picture is painted from: the same dice for them all, so that they are one machine's. */
const shownBy = (design: Design, { dice, glyphs }: Dressed) => ({
  design,
  words: wordsOf({ design, rolls: dice.under('words') }),
  glyphs,
  rolls: dice.under('look'),
});

function castOf({ genome, design, inside }: Designed, by: Dressed): Cast {
  const shown = shownBy(design, by);
  const { words } = shown;
  const rolls = by.dice.under('sound');
  return {
    genome,
    ...pick(shown, 'design', 'words'),
    game: gameOf(design),
    picture: pictureOf(shown),
    sound: soundOf({ design, rolls, name: words.title }),
    inside: inside && castOf(inside, by),
  };
}

/** What `text` says, made whole: the same sentence is the same machine wherever it is said. */
export function holdingOf(
  text: string,
  glyphs: Glyphs | null,
): Holding | Trouble {
  const reading = readScript(text);
  const { unknown, number } = reading;
  if (unknown.length > 0) return { unknown };
  const script = completeScript(reading);
  if ('gene' in script) return script;
  const designs = designsOf(script);
  const by = { dice: rollsOf(number), glyphs };
  const acts = (designs ?? []).map((one) => castOf(one, by));
  const [first] = acts;
  if (first === undefined) return { gene: '', fits: [] };
  return {
    ...first,
    text: spellScript(script),
    look: lookOf(shownBy(first.design, by)),
    kin: nearestTo(first.genome),
    acts,
  };
}
