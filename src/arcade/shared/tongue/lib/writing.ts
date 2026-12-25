import type { Rolls } from '../../rolls';
import type { Build, Hand } from '../config/hand';
import { ASKED_LEFT, OWN_MARKS } from '../config/marks';
import { apart, blotsOf, dotsOf } from './dots';
import { isStrange, shapesOf, turned } from './shapes';
import type { Speech, Syllable } from './speech';

/** The letters of a script. */
type Lettered = {
  /** By the character each is held as. */
  letters: Record<string, string>;
  /** The sounds a character stands for, or the mark it does. */
  sounds: Map<string, readonly string[]>;
};

/** A language's sounds put down on the net. */
export type Writing = Lettered & {
  /** The character each mark is written as, where the script has its own. */
  marks: ReadonlyMap<string, string>;
  spell: (word: readonly Syllable[]) => string;
};

/** The first character of the range that is nobody's. */
const FIRST = 0xe0_00;

/** The parts of a syllable's letter, told from any other's. */
const keyOf = (onset: string, vowel: string, coda = ''): string =>
  [onset, vowel, coda].join('/');

/** How far a letter's last form, or a mark, is to be from every letter there is. */
const OWN = 5;

/** Letters added one after another, each to the sounds it stands for. */
function casing(): Lettered & {
  add: (strokes: string, sounds: readonly string[]) => string;
} {
  const letters: Record<string, string> = {};
  const sounds = new Map<string, readonly string[]>();
  return {
    letters,
    sounds,
    add: (strokes, stands) => {
      const character = String.fromCodePoint(FIRST + sounds.size);
      letters[character] = strokes;
      sounds.set(character, stands);
      return character;
    },
  };
}

type Case = ReturnType<typeof casing>;

/** `sounds` with a shape each, the commonest given the plainest; none where shapes are too few. */
function matched(
  sounds: readonly string[],
  shapes: readonly string[],
): Map<string, string> | null {
  if (shapes.length < sounds.length) return null;
  return new Map(sounds.map((sound, nth) => [sound, shapes[nth] ?? '']));
}

type Spell = Writing['spell'];
type Letters = Extract<Hand, { writes: 'sounds' | 'syllables' }>;
type Blocks = Extract<Hand, { writes: 'blocks' }>;

function spellingSounds(
  { letters, turns, tail }: Letters,
  { sounds }: Speech,
  rolls: Rolls,
  into: Case,
): Spell | null {
  const turn = rolls.among('turn', turns);
  const shapes = matched(
    sounds,
    shapesOf(letters, sounds.length, rolls, (one) => [turned(one, turn)]),
  );
  if (shapes === null) return null;
  const within = new Map<string, string>();
  const last = new Map<string, string>();
  for (const [sound, shape] of shapes) {
    within.set(sound, into.add(turned(shape, turn), [sound]));
  }
  if (tail !== undefined) {
    const drawn = Object.values(into.letters).map((letter) => dotsOf(letter));
    for (const [sound, shape] of shapes) {
      const ended = turned(`${shape}|${tail}`, turn);
      const dots = dotsOf(ended);
      const isOwn =
        blotsOf(dots) === 0 &&
        isStrange(dots) &&
        drawn.every((other) => apart(dots, other) >= OWN);
      if (!isOwn) continue;
      drawn.push(dots);
      last.set(sound, into.add(ended, [sound]));
    }
  }
  return (word) => {
    const said = word.flatMap(({ onset, vowel, coda }) => [
      ...onset,
      vowel,
      ...(coda === undefined ? [] : [coda]),
    ]);
    return said
      .map(
        (sound, nth) =>
          (nth === said.length - 1 ? last.get(sound) : undefined) ??
          within.get(sound) ??
          '',
      )
      .join('');
  };
}

/** Spells a syllable as one letter where there is one, and what closes it as another where that has its own. */
const spellingBy =
  (known: ReadonlyMap<string, string>): Spell =>
  (word) =>
    word
      .map(({ onset, vowel, coda = '' }) => {
        const opens = onset[0] ?? '';
        const whole = known.get(keyOf(opens, vowel, coda));
        const open = known.get(keyOf(opens, vowel)) ?? '';
        return whole ?? open + (known.get(keyOf('', '', coda)) ?? '');
      })
      .join('');

function spellingSyllables(
  { letters, turns }: Letters,
  { consonants, vowels, codas }: Speech,
  rolls: Rolls,
  into: Case,
): Spell | null {
  const turn = rolls.among('turn', turns);
  const syllables = [
    ...['', ...consonants].flatMap((onset, nth) =>
      vowels.map((vowel, n) => ({
        stands: [onset, vowel, ''],
        rank: nth + n * 2,
      })),
    ),
    ...codas.map((coda, nth) => ({ stands: ['', '', coda], rank: nth })),
  ]
    .toSorted((one, other) => one.rank - other.rank)
    .map(({ stands }) => stands);
  const shapes = shapesOf(letters, syllables.length, rolls, (one) => [
    turned(one, turn),
  ]);
  if (shapes.length < syllables.length) return null;
  const known = new Map(
    syllables.map(([onset = '', vowel = '', coda = ''], nth) => [
      keyOf(onset, vowel, coda),
      into.add(turned(shapes[nth] ?? '', turn), [onset, vowel, coda]),
    ]),
  );
  return spellingBy(known);
}

function spellingBlocks(
  { onset, vowel, coda, turns }: Blocks,
  speech: Speech,
  rolls: Rolls,
  into: Case,
): Spell | null {
  const turn = rolls.among('turn', turns);
  const laid = (...parts: readonly string[]): string =>
    turned(parts.filter((part) => part !== '').join('|'), turn);
  /** The shapes of one place in a syllable, none alone being a letter to be mistaken. */
  const partsFor = (
    build: Build,
    sounds: readonly string[],
    place: string,
  ): Map<string, string> | null =>
    matched(
      sounds,
      shapesOf(build, sounds.length, rolls.under(place), () => []),
    );
  // Where a syllable is not closed within its letter, what closes it is a
  // letter that goes on in nothing.
  const goings = partsFor(
    vowel,
    coda === undefined ? [...speech.vowels, ''] : speech.vowels,
    'vowel',
  );
  const closings =
    coda === undefined
      ? new Map([['', '']])
      : partsFor(coda, ['', ...speech.codas], 'coda');
  if (goings === null || closings === null) return null;
  const opens = ['', ...speech.consonants];
  const openings = matched(
    opens,
    shapesOf(onset, opens.length, rolls.under('onset'), (one) =>
      [...goings.values()].flatMap((going) =>
        [...closings.values()].map((closing) => laid(one, going, closing)),
      ),
    ),
  );
  if (openings === null) return null;
  const known = new Map<string, string>();
  for (const [opening, open] of openings) {
    for (const [going, goes] of goings) {
      for (const [closing, closes] of closings) {
        if (going === '' && opening === '') continue;
        known.set(
          going === ''
            ? keyOf('', '', opening)
            : keyOf(opening, going, closing),
          into.add(laid(open, goes, closes), [opening, going, closing]),
        );
      }
    }
  }
  return spellingBy(known);
}

/** `speech` written by `hand`; none where these dice give it too few letters. */
export function writingOf(
  hand: Hand,
  speech: Speech,
  rolls: Rolls,
): Writing | null {
  const into = casing();
  const spell =
    hand.writes === 'blocks'
      ? spellingBlocks(hand, speech, rolls, into)
      : hand.writes === 'sounds'
        ? spellingSounds(hand, speech, rolls, into)
        : spellingSyllables(hand, speech, rolls, into);
  if (spell === null) return null;
  const drawn = Object.values(into.letters).map((letter) => dotsOf(letter));
  const marks = new Map<string, string>();
  for (const [mark, shapes] of Object.entries(OWN_MARKS)) {
    const own = rolls
      .shuffled(`mark/${mark}`, shapes)
      .find((shape) =>
        drawn.every((dots) => apart(dotsOf(shape), dots) >= OWN),
      );
    if (own !== undefined) marks.set(mark, into.add(own, [mark]));
  }
  if (hand.runs === 'left') marks.set('?', into.add(ASKED_LEFT, ['?']));
  const { letters, sounds } = into;
  return { letters, sounds, marks, spell };
}
