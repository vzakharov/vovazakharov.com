import type { Glyph } from './latin';
import { placedAt, type Polyline } from './polyline';
import { glyphAt, type Script } from './script';

/** What the characters of `text` are written as in `script`, in their order. */
function glyphsOf(text: string, script: Script): Glyph[] {
  const glyphs: Glyph[] = [];
  for (const char of text) glyphs.push(glyphAt(char, glyphs.length, script));
  return glyphs;
}

/**
 * `text` on one line as pen strokes in em units — cap height 1, baseline
 * y = 0, starting at x = 0 — written in `script`, its letters `spaced` further
 * apart than they stand of themselves. Lower case is written as capitals.
 */
export function strokes(text: string, script: Script, spaced = 0): Polyline[] {
  const set: Polyline[] = [];
  let pen = 0;
  for (const { lines, advance } of glyphsOf(text, script)) {
    set.push(...placedAt(lines, 1, pen));
    pen += advance + spaced;
  }
  return set;
}

/** How far `text` advances the pen in `script`, in em: its line's width. */
export const measure = (text: string, script: Script): number =>
  glyphsOf(text, script).reduce((pen, { advance }) => pen + advance, 0);
