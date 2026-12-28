import { pick } from '@/kernel/shared/lib/collections';
import type { WithText } from '@/kernel/shared/typings';

import { rollsOf } from '@/arcade/shared/rolls';
import {
  type Compiled,
  completeScript,
  type Designed,
  designsOf,
  everyAct,
  gameOf,
  type Kin,
  nearestTo,
  readScript,
  spellScript,
  type WithGame,
  type WithWords,
  type Words,
} from '@/arcade/entities/game';
import {
  type Glyphs,
  type Guise,
  guiseOf,
  pictureOf,
  type WithPicture,
} from '@/arcade/features/picture';
import {
  type Composer,
  soundOf,
  type Soundtrack,
} from '@/arcade/features/sound';

import { sayingsOf } from './sayings';

/** One act of a game, and all that shows it and sounds it. */
export type Cast = Compiled &
  WithGame &
  WithWords &
  WithPicture & {
    /** What is behind its doors; null where it has none. */
    inside: Cast | null;
    sound: Soundtrack;
  };

/**
 * A sentence's game: its first act, and what is the whole game's, `text` being
 * the sentence as the grammar spells it, what it left open filled in.
 */
export type Holding = Cast &
  WithText & {
    look: Guise;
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

  const castOf = (designed: Designed, outer: Cast | null = null): Cast => {
    const { genome, design, inside } = designed;
    const nth = all.indexOf(designed);
    const words = says[nth];
    if (words === undefined) throw new Error(`An act says nothing: ${text}`);
    // The same dice for every act, so that they are one machine's.
    const shown = { design, words, glyphs, rolls: dice.under('look') };
    const { title: name } = words;
    const rolls = dice.under('sound');
    const by = composerOf?.(spelled, nth, name);
    const cast: Cast = {
      genome,
      ...pick(shown, 'design', 'words'),
      game: gameOf(design),
      picture: pictureOf(shown, {}, outer?.picture.behind),
      sound: soundOf({ design, rolls, name, by }),
      inside: null,
    };
    return { ...cast, inside: inside && castOf(inside, cast) };
  };
  const acts = designs.map((one) => castOf(one));
  const [first] = acts;
  if (first === undefined) return { gene: '', fits: [] };
  const { design, words, genome } = first;
  return {
    ...first,
    text: spelled,
    look: guiseOf({ design, words, glyphs, rolls: dice.under('look') }),
    kin: nearestTo(genome),
    acts,
  };
}
