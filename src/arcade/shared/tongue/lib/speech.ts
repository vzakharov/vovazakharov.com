import type { Rolls } from '../../rolls';
import type { Room } from '../config/hand';
import {
  BRIGHT,
  CLOSING,
  CONSONANTS,
  DARK,
  GLIDING,
  type Sound,
  VOWELS,
} from '../config/sounds';

/** One syllable of a word; no `coda` where it ends in its vowel. */
export type Syllable = {
  onset: readonly string[];
  vowel: string;
  coda?: string;
};

/** What a language sounds like, the commonest sounds first. */
export type Speech = {
  consonants: readonly string[];
  vowels: readonly string[];
  codas: readonly string[];
  /** Consonants and vowels together. */
  sounds: readonly string[];
  /** A word of so many syllables, each name another. */
  word: (name: string, syllables: number) => Syllable[];
  /** What is put after a word to bend it. */
  ending: (name: string) => Syllable;
};

type Used = readonly [sound: string, uses: number];

/** The sounds a language has of `sounds`: those that come up, never fewer than `least` nor more than `most`. */
function inventory(
  sounds: readonly Sound[],
  least: number,
  most: number,
  rolls: Rolls,
): Used[] {
  return sounds
    .map(([sound, has, uses]) => ({
      sound,
      // No two languages lean on the same sounds.
      uses: uses * (0.35 + 1.3 * rolls.share(`uses/${sound}`)),
      doubt: rolls.share(`has/${sound}`) - has,
    }))
    .toSorted((one, other) => one.doubt - other.doubt)
    .filter(({ doubt }, nth) => nth < least || (nth < most && doubt < 0))
    .toSorted((one, other) => other.uses - one.uses)
    .map(({ sound, uses }) => [sound, uses]);
}

const namesOf = (used: readonly Used[]): string[] =>
  used.map(([sound]) => sound);

export function speechOf(room: Room, rolls: Rolls): Speech {
  const consonants = inventory(
    CONSONANTS,
    Math.min(room.consonants, 14),
    room.consonants,
    rolls.under('consonants'),
  );
  const vowels = inventory(VOWELS, 3, room.vowels, rolls.under('vowels'));
  const codas = rolls
    .shuffled(
      'codas',
      consonants.filter(
        ([sound]) => room.codas === undefined || CLOSING.includes(sound),
      ),
    )
    .slice(0, room.codas ?? rolls.whole('codas/many', 4, 9));
  const glides = namesOf(consonants).filter((one) => GLIDING.includes(one));
  const closes =
    codas.length === 0 ? 0 : rolls.among('closes', [0.2, 0.4, 0.6]);
  const clusters =
    room.clusters === true ? rolls.among('clusters', [0, 0.12, 0.25]) : 0;
  const isHarmonious = rolls.happens('harmony', 0.4);
  const bare = rolls.among('bare', [0.1, 0.25, 0.4]);

  const vowelFor = (dice: Rolls, isBright: boolean): string => {
    const against = isBright ? DARK : BRIGHT;
    const fit = vowels.filter(
      ([sound]) => !isHarmonious || !against.includes(sound),
    );
    return dice.weighed('vowel', fit.length === 0 ? vowels : fit);
  };
  const onsetFor = (dice: Rolls): string[] => {
    const first = dice.weighed('onset', consonants);
    const isPair = !GLIDING.includes(first) && dice.happens('pair', clusters);
    return isPair && glides.length > 0
      ? [first, dice.among('glide', glides)]
      : [first];
  };
  return {
    consonants: namesOf(consonants),
    vowels: namesOf(vowels),
    codas: namesOf(codas),
    sounds: namesOf(
      [...consonants, ...vowels].toSorted(([, one], [, other]) => other - one),
    ),
    word: (name, syllables) => {
      const dice = rolls.under(`word/${name}`);
      const isBright = dice.happens('bright', 0.5);
      return Array.from({ length: syllables }, (_, nth): Syllable => {
        const here = dice.under(String(nth));
        const isBare = nth === 0 && here.happens('bare', bare);
        // A word closes more often at its end than inside it.
        const isClosed = here.happens(
          'closes',
          closes * (nth === syllables - 1 ? 1.5 : 0.6),
        );
        return {
          onset: isBare ? [] : onsetFor(here),
          vowel: vowelFor(here, isBright),
          ...(isClosed ? { coda: here.weighed('coda', codas) } : {}),
        };
      });
    },
    ending: (name) => {
      const dice = rolls.under(`ending/${name}`);
      return {
        onset: [dice.weighed('onset', consonants)],
        vowel: vowelFor(dice, dice.happens('bright', 0.5)),
      };
    },
  };
}
