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
 * hatch, the way down one falling into a dark hole, a drawing some creature on
 * its sheet, a score a joystick. Every glyph is edged to show on a lit room and
 * in the fog alike.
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
        'M5 4.2l1.2 2M11 4.2l-1.2 2M5.6 8.2a2.4 2.4 0 0 1 4.8 0v2.4h-4.8zM5.6 9.6l-1.4-1M10.4 9.6l1.4-1M6.6 10.8v1.8M9.4 10.8v1.8',
      nib: 1.1,
      fill: 'scribble',
      stroke: 'scribble',
    },
    { drawnAs: 'M7 8.1v.1M9 8.1v.1', nib: 1.2, stroke: 'paper' },
  ],
  scores: [
    {
      drawnAs:
        'M10.4 1.4a2.8 2.8 0 1 1 0 5.6a2.8 2.8 0 1 1 0-5.6zM9.3 7l-1.6 3.6M1.8 14.4v-1.8a2 2 0 0 1 2-2h8.4a2 2 0 0 1 2 2v1.8z',
      fill: 'score',
      ...INK,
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
