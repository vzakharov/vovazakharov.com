import { glyphIn, LATIN, type Point, scriptOf } from '@/cube/shared/lettering';

import { isArcade } from './arcade-floor';

/** What a machine's letters are written on: a net this many squares across and down. */
const ACROSS = 4;
const DOWN = 6;

const WRITTEN = Array.from({ length: 36 }, (_, at) =>
  at.toString(36).toUpperCase(),
);

const nettedAt = (at: number, most: number): number =>
  Math.min(most, Math.max(0, Math.round(at)));

/** `lines` on the net, as wide as it takes them, in the middle of it. */
function netted(lines: ReadonlyArray<readonly Point[]>): string {
  const xs = lines.flat().map(([x]) => x);
  const left = Math.min(...xs);
  const wide = Math.max(...xs) - left;
  const scale = Math.min(DOWN, ACROSS / Math.max(wide, 0.01));
  const margin = (ACROSS - wide * scale) / 2;
  return lines
    .map((line) =>
      line
        .map(
          ([x, y]) =>
            `${String(nettedAt(margin + (x - left) * scale, ACROSS))}${String(nettedAt((1 - y) * DOWN, DOWN))}`,
        )
        .filter((node, n, all) => node !== all[n - 1])
        .join(' '),
    )
    .join('|');
}

/**
 * The letters floor `n` does not write in Latin, in strokes on a machine's
 * net, by the capital; null where it writes them all so, and on an arcade's.
 */
export function floorGlyphs(
  n: number,
): Readonly<Record<string, string>> | null {
  if (isArcade(n)) return null;
  const script = scriptOf(n);
  const own = WRITTEN.flatMap((letter) => {
    const glyph = glyphIn(letter, script);
    return glyph === glyphIn(letter, LATIN)
      ? []
      : [[letter, netted(glyph.lines)] as const];
  });
  return own.length === 0 ? null : Object.fromEntries(own);
}
