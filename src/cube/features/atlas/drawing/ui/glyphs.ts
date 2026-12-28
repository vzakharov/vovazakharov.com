import type { Palette } from '../../canvas';
import type { Mark, Marked } from '../model/marks';

/**
 * A line of a glyph on a square 16 a side, and the colours it is filled and
 * drawn with, `rim` the one that edges it.
 */
type Line = { drawnAs: string } & Partial<
  Record<'rim' | 'fill' | 'stroke', keyof Palette>
>;

const INK = { rim: 'paper', stroke: 'wall' } as const;

/**
 * What each mark is drawn as: the way in is an arrow falling out of an open
 * hatch, the way down one falling into a dark hole, and every glyph is edged to
 * show on a lit room and in the fog alike.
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
    { drawnAs: 'M3 1h10v14h-10z', fill: 'paper', stroke: 'wall' },
    { drawnAs: 'M5.5 10.5c0-6 3-6 2.5-2.5s2.5 3 2.5-2.5', stroke: 'scribble' },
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
const LINE = 1.6;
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
    for (const { drawnAs, rim, fill, stroke } of DRAWN[mark]) {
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
        context.lineWidth = LINE;
        context.strokeStyle = palette[stroke];
        context.stroke(line);
      }
    }
    context.restore();
  }
}
