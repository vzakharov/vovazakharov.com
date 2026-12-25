/** A tongue's letters laid out as a type founder's specimen, small and large. */
import { blankGlass, type Glass } from '@/arcade/shared/glass';
import { laid, LATIN, type Tongue, waysOf } from '@/arcade/shared/tongue';

type Ink = readonly [red: number, green: number, blue: number];

const PALE: Ink = [236, 232, 214];
const GOLD: Ink = [255, 196, 64];
const DIM: Ink = [120, 150, 160];
const RIM: Ink = [150, 30, 60];

const WIDE = 1080;
const MARGIN = 12;

/** The marks a line of Latin has besides its letters. */
const POINTS: Readonly<Record<string, string>> = {
  '.': '26 26',
  ',': '25 26 17',
  '!': '20 24|26 26',
  '?': '01 10 30 41 42 24|26 26',
  '-': '13 33',
  "'": '20 21',
  '©': '10 30 41 45 36 16 05 01 10|32 22 24 34',
};

function fill(
  { wide, tall, pixels }: Glass,
  { x, y, long, deep }: Record<'x' | 'y' | 'long' | 'deep', number>,
  ink: Ink,
): void {
  for (let row = Math.max(0, y); row < Math.min(tall, y + deep); row += 1) {
    for (let at = Math.max(0, x); at < Math.min(wide, x + long); at += 1) {
      pixels.set(ink, (row * wide + at) * 4);
    }
  }
}

/** The dots of a letter of 5 by 7, each as `x` and `y`. */
function dotted(letter: string): Array<readonly [number, number]> {
  return waysOf(letter).flatMap((way) =>
    way.flatMap(([x, y], n) => {
      const [fx, fy] = way[n - 1] ?? [x, y];
      const steps = Math.max(1, Math.abs(x - fx), Math.abs(y - fy));
      return Array.from(
        { length: steps + 1 },
        (_, step) =>
          [
            fx + Math.round(((x - fx) * step) / steps),
            fy + Math.round(((y - fy) * step) / steps),
          ] as const,
      );
    }),
  );
}

type Written = {
  letters: Readonly<Record<string, string>>;
  /** The row that runs on from letter to letter, where one does. */
  joins?: number;
};

/** Our own letters alone. */
const OURS: Written = { letters: {} };

/** The row every letter of a script reaches both sides of, which a ROM draws across the gap between two. */
function joinOf({ letters }: Tongue): number | undefined {
  const all = Object.values(letters).map((letter) => dotted(letter));
  return [0, 1, 2, 3, 4, 5, 6].find((row) => {
    const across = all.filter((dots) =>
      [0, 4].every((x) => dots.some(([dx, dy]) => dx === x && dy === row)),
    );
    return across.length > all.length * 0.75;
  });
}

/** The strokes of each character of `line`, a letter's going on to the next where the script's do. */
function strokesOf(line: string, { letters, joins }: Written): string[] {
  const characters = Array.from(line, (character) => character);
  const reaches = (letter: string | undefined, x: number): boolean =>
    dotted(letters[letter ?? ''] ?? '06').some(
      ([dx, dy]) => dx === x && dy === joins,
    );
  return characters.map((letter, nth) => {
    const strokes =
      letters[letter] ??
      POINTS[letter] ??
      LATIN[letter] ??
      LATIN[letter.toUpperCase()] ??
      '';
    const isJoined =
      joins !== undefined &&
      reaches(letter, 4) &&
      reaches(characters[nth + 1], 0);
    return isJoined
      ? `${strokes}|4${String(joins)} 5${String(joins)}`
      : strokes;
  });
}

type At = { x: number; y: number; scale: number };
type SmallAt = At & { ink: Ink };

/** `line` in dots `scale` wide, five by seven to a letter and one between two. */
function small(
  glass: Glass,
  line: string,
  { x, y, scale, ink }: SmallAt,
  written = OURS,
): void {
  for (const [nth, strokes] of strokesOf(line, written).entries()) {
    if (strokes === '') continue;
    const left = x + nth * 6 * scale;
    for (const [dx, dy] of dotted(strokes)) {
      fill(
        glass,
        { x: left + dx * scale, y: y + dy * scale, long: scale, deep: scale },
        ink,
      );
    }
  }
}

/** How far `(x, y)` is from a letter's strokes, in squares of the net. */
function farFrom(
  ways: ReturnType<typeof waysOf>,
  x: number,
  y: number,
): number {
  let best = Number.POSITIVE_INFINITY;
  for (const way of ways) {
    for (const [n, [tx, ty]] of way.entries()) {
      const [fx, fy] = way[n - 1] ?? [tx, ty];
      const [dx, dy] = [tx - fx, ty - fy];
      const long = dx * dx + dy * dy;
      const along =
        long === 0
          ? 0
          : Math.max(0, Math.min(1, ((x - fx) * dx + (y - fy) * dy) / long));
      best = Math.min(
        best,
        Math.hypot(x - fx - dx * along, y - fy - dy * along),
      );
    }
  }
  return best;
}

type LargeAt = At & { stem: number; rim: number };

/** `line` in fat strokes with a rim, a square of the net `scale` pixels wide; how far it went. */
function large(
  glass: Glass,
  line: string,
  { x: from, y: top, scale, stem, rim }: LargeAt,
  written: Written,
): number {
  let left = from;
  const edge = stem + rim;
  const placed = strokesOf(line, written).flatMap((strokes) => {
    if (strokes === '') {
      left += 2.6 * scale;
      return [];
    }
    const ways = waysOf(strokes);
    const across = ways.flat().map(([x]) => x);
    const [least, most] = [Math.min(...across), Math.max(...across)];
    const letter = { ways, left: left - least * scale, long: most - least };
    const gap = most > 4 ? 0 : stem * 2 + 0.55;
    left += (most - least + gap) * scale;
    return [letter];
  });
  // Every rim lies under every face, so that joined letters are one.
  for (const [reach, ink] of [
    [edge, RIM],
    [stem, GOLD],
  ] as const) {
    for (const { ways, left: at } of placed) {
      for (let y = 0; y < (6 + edge * 2) * scale; y += 1) {
        for (let x = 0; x < (5 + edge * 2) * scale; x += 1) {
          if (farFrom(ways, x / scale - edge, y / scale - edge) > reach) {
            continue;
          }
          fill(
            glass,
            { x: Math.round(at) + x, y: top + y, long: 1, deep: 1 },
            ink,
          );
        }
      }
    }
  }
  return left;
}

/** What a scholar writes, in the letters a cheap ROM has. */
const plain = (latin: string): string =>
  latin
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll('ł', 'l')
    .replaceAll('ı', 'i');

/** The sheet of `tongue`, `english` below its letters as it says it, with what a scholar would write. */
export function specimenOf(
  tongue: Tongue,
  name: string,
  title: string,
  english: readonly string[],
): Glass {
  const glass = blankGlass(WIDE, 470);
  const { letters, runs, say, latin } = tongue;
  const written = { letters, joins: joinOf(tongue) };
  const all = Object.keys(letters);
  small(glass, `${name}  ${String(all.length)}`, {
    x: MARGIN,
    y: 8,
    scale: 2,
    ink: DIM,
  });
  for (let row = 0; row < 2; row += 1) {
    small(
      glass,
      all.slice(row * 29, row * 29 + 29).join(' '),
      { x: MARGIN, y: 32 + row * 30, scale: 3, ink: PALE },
      { letters },
    );
  }
  let left = MARGIN;
  let top = 98;
  for (const letter of all) {
    if (left > WIDE - 50) {
      left = MARGIN;
      top += 58;
      if (top > 170) break;
    }
    const at = { x: left, y: top, scale: 6.5, stem: 0.5, rim: 0 };
    left = large(glass, letter, at, { letters }) + 6;
  }
  const said = say(title);
  large(
    glass,
    laid(said, runs),
    { x: MARGIN, y: 218, scale: 9, stem: 0.62, rim: 0.4 },
    written,
  );
  small(glass, plain(latin(said)), { x: MARGIN, y: 302, scale: 2, ink: DIM });
  for (const [nth, line] of english.entries()) {
    const text = say(line);
    const y = 326 + nth * 28;
    const x = runs === 'right' ? MARGIN : 636 - text.length * 12;
    small(glass, laid(text, runs), { x, y, scale: 2, ink: PALE }, written);
    small(glass, plain(latin(text)), { x: 660, y: y + 3, scale: 1, ink: DIM });
  }
  return glass;
}
