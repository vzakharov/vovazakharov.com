/**
 * The letters a machine writes in: small ones, dot by dot, and its name as a
 * painted sign. Both come from the same strokes, on a net 0 to 4 across and 0
 * to 6 down.
 */

export { breakable, type Font, fontOf } from './lib/font';
export { FILLS, type Lettering, logoOf, PENS, STANCES } from './lib/logo';
export type { WithGlyphs } from './lib/strokes';
export type { Glyphs } from './model/glyphs';
