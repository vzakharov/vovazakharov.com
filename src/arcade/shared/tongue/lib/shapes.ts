import type { Rolls } from '../../rolls';
import type { Build, Turn } from '../config/hand';
import { LATIN } from '../config/latin';
import { apart, blotsOf, type Dots, dotsOf, waysOf } from './dots';

/** How many letters are built before a script is given up on. */
const TRIES = 700;

/** How far apart two letters are to be, tried from the first down. */
const APART = [8, 7, 6, 5, 4, 3];

/** How far a letter is to be from every one a passer-by reads already. */
const STRANGE = 5;

/** Latin, each letter also a dot aside and a dot up or down, where the eye still reads it. */
const KNOWN: readonly Dots[] = Object.values(LATIN).flatMap((letter) =>
  [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].map(([right, down]) => dotsOf(letter, right, down)),
);

export const isStrange = (dots: Dots): boolean =>
  KNOWN.every((known) => apart(dots, known) >= STRANGE);

const written = (ways: ReturnType<typeof waysOf>): string =>
  ways
    .map((way) => way.map(([x, y]) => `${String(x)}${String(y)}`).join(' '))
    .join('|');

/** `letter` as a whole script is turned. */
export const turned = (letter: string, turn: Turn): string =>
  turn === 'as is'
    ? letter
    : written(
        waysOf(letter).map((way) =>
          way.map(([x, y]) => (turn === 'aside' ? [4 - x, y] : [x, 6 - y])),
        ),
      );

/** What a script builds its letters of, thrown out of all a build knows: letters in the order they come up. */
export function thrown(build: Build, rolls: Rolls): string[] {
  const known = new Map(
    Object.entries(build.places).map(([place, { knows, of }]) => {
      const strokes = of.filter((stroke) => stroke !== '');
      const kept = rolls.shuffled(`knows/${place}`, strokes).slice(0, knows);
      return [place, strokes.length < of.length ? ['', ...kept] : kept];
    }),
  );
  const letters = new Set<string>();
  for (let n = 0; n < TRIES; n += 1) {
    const dice = rolls.under(`letter/${String(n)}`);
    const places = dice.weighed('plan', build.plans);
    letters.add(
      places
        .map((place) => dice.among(place, known.get(place) ?? []))
        .filter((stroke) => stroke !== '')
        .join('|'),
    );
  }
  return [...letters];
}

/** What a letter looks like in all the company it is met in: by itself, or beside each of a syllable's other parts. */
type Seen = (letter: string) => readonly string[];

/**
 * `wanted` letters no two of which could be taken for one another, none for a
 * Latin one, and none a blot; the plainest first. Fewer where the build has no
 * more.
 */
export function shapesOf(
  build: Build,
  wanted: number,
  rolls: Rolls,
  seen: Seen,
): string[] {
  const [least, most] = build.ink;
  const letters = thrown(build, rolls).flatMap((letter) => {
    const dots = dotsOf(letter);
    if (dots.ink < least || dots.ink > most) return [];
    const isFit = seen(letter).every((whole) => {
      const all = dotsOf(whole);
      return blotsOf(all) === 0 && isStrange(all);
    });
    return isFit ? [{ letter, dots }] : [];
  });
  const gaps = letters.map(({ dots }) =>
    letters.map((other) => apart(dots, other.dots)),
  );
  let kept: number[] = [];
  for (const enough of APART) {
    kept = [];
    // Those with the fewest doubles go first, or a few middling letters would
    // shut out all the rest.
    const crowds = gaps.map((row) => row.filter((gap) => gap < enough).length);
    const order = [...letters.keys()].toSorted(
      (one, other) => (crowds[one] ?? 0) - (crowds[other] ?? 0),
    );
    for (const one of order) {
      if (kept.length === wanted) break;
      if (kept.every((other) => (gaps[one]?.[other] ?? 0) >= enough)) {
        kept.push(one);
      }
    }
    if (kept.length === wanted) break;
  }
  return kept
    .flatMap((nth) => letters[nth] ?? [])
    .toSorted((one, other) => one.dots.ink - other.dots.ink)
    .map(({ letter }) => letter);
}
