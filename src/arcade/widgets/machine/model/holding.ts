import { pick } from '@/kernel/shared/lib/collections';

import { rollsOf } from '@/arcade/shared/rolls';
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
import { type Composer, type Sound, soundOf } from '@/arcade/features/sound';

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

/** Who composes the sound of an act: the `nth` of the sentence `text`, in the order of `everyAct`, which calls itself `name`. */
export type ComposerOf = (text: string, nth: number, name: string) => Composer;

export type Dressing = {
  /** What a machine is lettered in; null for Latin. */
  glyphs?: Glyphs | null;
  /** Without one, its sound is composed where it is asked for. */
  composerOf?: ComposerOf;
};

/**
 * What `text` says, made whole: the same sentence is the same machine wherever
 * it is said. `sayings` are its own, for whoever has had them made already.
 */
export function holdingOf(
  text: string,
  { glyphs = null, composerOf }: Dressing = {},
  sayings?: readonly Words[],
): Holding | Trouble {
  const reading = readScript(text);
  const { unknown, number } = reading;
  if (unknown.length > 0) return { unknown };
  const script = completeScript(reading);
  if ('gene' in script) return script;
  const spelled = spellScript(script);
  const designs = designsOf(script) ?? [];
  const all = everyAct(designs);
  const says = sayings ?? sayingsOf(designs, number);
  const dice = rollsOf(number);

  const castOf = (designed: Designed): Cast => {
    const { genome, design, inside } = designed;
    const nth = all.indexOf(designed);
    const words = says[nth];
    if (words === undefined) throw new Error(`An act says nothing: ${text}`);
    // The same dice for every act, so that they are one machine's.
    const shown = { design, words, glyphs, rolls: dice.under('look') };
    const { title: name } = words;
    const rolls = dice.under('sound');
    const by = composerOf?.(spelled, nth, name);
    return {
      genome,
      ...pick(shown, 'design', 'words'),
      game: gameOf(design),
      picture: pictureOf(shown),
      sound: soundOf({ design, rolls, name, by }),
      inside: inside && castOf(inside),
    };
  };
  const acts = designs.map((one) => castOf(one));
  const [first] = acts;
  if (first === undefined) return { gene: '', fits: [] };
  const { design, words, genome } = first;
  return {
    ...first,
    text: spelled,
    look: lookOf({ design, words, glyphs, rolls: dice.under('look') }),
    kin: nearestTo(genome),
    acts,
  };
}
