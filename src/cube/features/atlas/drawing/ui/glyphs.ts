import type { Palette } from '../../canvas';
import type { Mark, Marked } from '../model/marks';

/**
 * A line of a glyph on a square 16 a side, the colours it is filled and drawn
 * with, `rim` the one that edges it, and how wide it is where not as most are.
 */
type Line = { drawnAs: string; nib?: number } & Partial<
  Record<'rim' | 'fill' | 'stroke', keyof Palette>
>;

const INK = { rim: 'paper', stroke: 'wall' } as const;

/**
 * What each mark is drawn as: the way in is an arrow falling out of an open
 * hatch, the way down one falling into a dark hole, a drawing a matchstick
 * person on a sheet, a score a one-eyed monster, one of no game ever sold.
 * Every glyph is edged to show on a lit room and in the fog alike.
 */
const DRAWN: Record<Mark, readonly Line[]> = {
  hole: [
    { drawnAs: 'M4.7 9.5h9.8l-3.2 4.7h-9.8z', fill: 'wall', ...INK },
    { drawnAs: 'M8 1.5v7.3M5.2 6.2l2.8 2.8l2.8-2.8', ...INK },
  ],
  landing: [
    {
      drawnAs: 'M4.7 1.8h9.8l-3.2 4.7h-9.8zM8 4.2v10M5.2 11.6l2.8 2.8l2.8-2.8',
      fill: 'paper',
      ...INK,
    },
  ],
  drawing: [
    { drawnAs: 'M2 1h12v14h-12z', fill: 'paper', stroke: 'wall' },
    {
      drawnAs:
        'M8 3.3a1.3 1.3 0 1 1 0 2.6a1.3 1.3 0 1 1 0-2.6zM8 5.9v3.9M5.2 7.3h5.6M8 9.8l-2.1 3M8 9.8l2.1 3',
      nib: 1.1,
      stroke: 'scribble',
    },
  ],
  scores: [
    {
      drawnAs:
        'M2.6 1.4h1.2v1.2h1.2v1.2h6v-1.2h1.2v-1.2h1.2v2.4h-1.2v1.2h1.2v6h-1.2v3.6h-1.2v-2.4h-2.4v2.4h-1.2v-2.4h-2.4v2.4h-1.2v-3.6h-1.2v-6h1.2v-1.2h-1.2z',
      nib: 0.9,
      fill: 'score',
      ...INK,
    },
    { drawnAs: 'M6 6h4v4h-4z', nib: 0.6, fill: 'paper', stroke: 'wall' },
    {
      drawnAs: 'M7.4 7.4h1.2v1.2h-1.2z',
      nib: 0.6,
      fill: 'wall',
      stroke: 'wall',
    },
  ],
};

const GLYPH_SIDE = 16;
/** How wide a line is, but for one with a nib of its own. */
const NIB = 1.6;
/** How wide a line is with the rim on both its sides. */
const RIMMED = 3.8;

/** `marks` drawn, the later over the earlier. */
export function glyphs(
  context: CanvasRenderingContext2D,
  marks: readonly Marked[],
  palette: Palette,
): void {
  for (const { mark, centre, across } of marks) {
    context.save();
    context.translate(centre.x - across / 2, centre.y - across / 2);
    context.scale(across / GLYPH_SIDE, across / GLYPH_SIDE);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const { drawnAs, nib = NIB, rim, fill, stroke } of DRAWN[mark]) {
      const line = new Path2D(drawnAs);
      if (rim !== undefined) {
        context.lineWidth = RIMMED;
        context.strokeStyle = palette[rim];
        context.stroke(line);
      }
      if (fill !== undefined) {
        context.fillStyle = palette[fill];
        context.fill(line);
      }
      if (stroke !== undefined) {
        context.lineWidth = nib;
        context.strokeStyle = palette[stroke];
        context.stroke(line);
      }
    }
    context.restore();
  }
}
