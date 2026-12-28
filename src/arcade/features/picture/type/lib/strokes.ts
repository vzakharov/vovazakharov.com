import { ALWAYS_CUT, LATIN, STAND_INS } from '../config/letters';
import type { Glyphs } from '../model/glyphs';

/** A place on the letters' net: from 0 to 4 across, 0 to 6 down. */
export type Node = readonly [number, number];

/** The letters a machine writes in, and in Latin those it lacks; null where all is Latin. */
export type WithGlyphs = { glyphs: Glyphs | null };

/** How a machine's letters are written, small or large. */
export type Script = WithGlyphs & {
  /** How thick strokes down and strokes across are, in the letters' own measure. */
  stem: number;
  bar: number;
  /** Whether corners are square rather than cut. */
  square: boolean;
  /** How far down the middle bar of a letter lies, 3 being half way. */
  waist: number;
};

/** The way with each cut corner put back, on the far side from the letter's middle. */
function squared(way: readonly Node[]): Node[] {
  return way.flatMap((to, n): Node[] => {
    const from = way[n - 1];
    if (from === undefined) return [to];
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    if (Math.abs(dx) !== 1 || Math.abs(dy) !== 1) return [to];
    const isOuter = Math.abs(to[0] - 2) > Math.abs(from[0] - 2);
    const corner: Node = isOuter ? [to[0], from[1]] : [from[0], to[1]];
    // Where two bows meet at the waist there is no corner to put back.
    return corner[1] === 3 ? [to] : [corner, to];
  });
}

/** The strokes of `letter`; none for a space, a box for what no ROM has. The first of `rather` that has it is written by, before `LATIN`. */
export function strokesOf(
  letter: string,
  script: Script,
  rather: readonly Glyphs[] = [],
): Node[][] {
  if (letter === ' ') return [];
  const { glyphs, square, waist } = script;
  const known = STAND_INS[letter] ?? letter.toUpperCase();
  const own = glyphs?.[known];
  const by = [...rather, LATIN].find((strokes) => known in strokes);
  const written = own ?? by?.[known] ?? '00 40 46 06 00';
  const isSquare = square && own === undefined && !ALWAYS_CUT.has(known);
  const sunk = (y: number): number =>
    y <= 3 ? (y * waist) / 3 : waist + ((y - 3) * (6 - waist)) / 3;
  return written.split('|').map((stroke) => {
    const way = stroke
      .split(' ')
      .map((node): Node => [Number(node[0]), Number(node[1])]);
    return (isSquare ? squared(way) : way).map(([x, y]): Node => [x, sunk(y)]);
  });
}
