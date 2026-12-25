import {
  compile,
  complete,
  type Design,
  type Game,
  gameOf,
  type Genome,
  type Misfit,
  readSentence,
  spell,
  type Words,
} from '@/arcade/entities/game';
import { lookOf, type Picture, pictureOf } from '@/arcade/features/picture';
import { type Sound, soundOf } from '@/arcade/features/sound';
import { rollsOf } from '@/arcade/shared/rolls';

import { wordsFor } from '../lib/stand-ins';

/** A sentence's game with all that shows it and sounds it. */
export type Cabinet = {
  /** The sentence as the grammar spells it, what it left open filled in. */
  text: string;
  genome: Genome;
  design: Design;
  game: Game;
  words: Words;
  picture: Picture;
  sound: Sound;
  /** The colour its glass throws on what is near. */
  glow: readonly number[];
};

/** Why a sentence says no game: words nobody knows, or a gene where it does not fit. */
export type Trouble = { unknown: readonly string[] } | Misfit;

export function cabinetOf(text: string): Cabinet | Trouble {
  const { said, unknown, number, heat } = readSentence(text);
  if (unknown.length > 0) return { unknown };
  const dice = rollsOf(number);
  const genome = complete(said, dice);
  if ('gene' in genome) return genome;
  const design = compile(genome, dice, heat);
  if (design === null) return { gene: genome.aim, fits: [] };
  const words = wordsFor(design, dice.under('words'));
  const machine = { design, words, rolls: dice.under('look') };
  return {
    text: spell(genome, { number, heat }),
    genome,
    design,
    game: gameOf(design),
    words,
    picture: pictureOf(machine),
    sound: soundOf({
      design,
      rolls: dice.under('sound'),
      name: words.title,
    }),
    glow: lookOf(machine).glow,
  };
}
