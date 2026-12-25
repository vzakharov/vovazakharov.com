import { rollsOf } from '@/arcade/shared/rolls';
import {
  compile,
  complete,
  type Design,
  type Game,
  gameOf,
  type Genome,
  type Kin,
  nearestTo,
  readSentence,
  spell,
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

/** A sentence's game, and all that shows it and sounds it. */
export type Holding = {
  /** The sentence as the grammar spells it, what it left open filled in. */
  text: string;
  genome: Genome;
  design: Design;
  game: Game;
  words: Words;
  picture: Picture;
  look: Look;
  sound: Sound;
  /** The known game nearest to it. */
  kin: Kin;
};

/** Why a sentence says no game: words nobody knows, or a gene where it does not fit. */
export type Trouble =
  | { unknown: readonly string[] }
  | { gene: string; fits: readonly string[] };

/** What `text` says, made whole: the same sentence is the same machine wherever it is said. */
export function holdingOf(
  text: string,
  glyphs: Glyphs | null,
): Holding | Trouble {
  const { said, unknown, number, heat } = readSentence(text);
  if (unknown.length > 0) return { unknown };
  const dice = rollsOf(number);
  const genome = complete(said, dice);
  if ('gene' in genome) return genome;
  const design = compile(genome, dice, heat);
  if (design === null) return { gene: genome.aim, fits: [] };
  const words = wordsOf({ design, rolls: dice.under('words') });
  const shown = { design, words, glyphs, rolls: dice.under('look') };
  const name = words.title;
  return {
    text: spell(genome, { number, heat }),
    genome,
    design,
    game: gameOf(design),
    words,
    picture: pictureOf(shown),
    look: lookOf(shown),
    sound: soundOf({ design, rolls: dice.under('sound'), name }),
    kin: nearestTo(genome),
  };
}
