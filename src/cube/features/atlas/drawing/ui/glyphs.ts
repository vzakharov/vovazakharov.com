import type { Palette } from '../../canvas';
import type { Mark, Marked } from '../model/marks';

/** A line of a glyph on a square 16 a side, and the colours it is filled and drawn with. */
type Line = { drawnAs: string } & Partial<
  Record<'fill' | 'stroke', keyof Palette>
>;

const PLATE =
  'M2.5 1.5h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z';

/**
 * What each mark is drawn as: the way down is dark and the one overhead light,
 * each with an arrow towards it, and every glyph is rimmed to show on a lit room
 * and in the fog alike.
 */
const DRAWN: Record<Mark, readonly Line[]> = {
  hole: [
    { drawnAs: PLATE, fill: 'wall', stroke: 'paper' },
    { drawnAs: 'M4.5 6.5l3.5 4l3.5-4', stroke: 'paper' },
  ],
  landing: [
    { drawnAs: PLATE, fill: 'paper', stroke: 'wall' },
    { drawnAs: 'M4.5 9.5l3.5-4l3.5 4', stroke: 'wall' },
  ],
  drawing: [
    { drawnAs: 'M3 1h10v14h-10z', fill: 'paper', stroke: 'wall' },
    { drawnAs: 'M5.5 10.5c0-6 3-6 2.5-2.5s2.5 3 2.5-2.5', stroke: 'scribble' },
  ],
  scores: [
    {
      drawnAs:
        'M8 .8l2.2 4.7l5.1 .6l-3.8 3.5l1 5.1l-4.5-2.5l-4.5 2.5l1-5.1l-3.8-3.5l5.1-.6z',
      fill: 'score',
      stroke: 'wall',
    },
  ],
  mannequin: [
    {
      drawnAs:
        'M8.5 .8c.5 3 4.5 4.7 4.5 9a5 5 0 0 1-10 0c0-2 1-3.3 2-4.3c.3 1.2 .8 1.8 1.5 2c-.3-2.7 .5-5.2 2-6.7z',
      fill: 'flame',
      stroke: 'wall',
    },
  ],
};

const GLYPH_SIDE = 16;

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
    context.lineWidth = 1.6;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const { drawnAs, fill, stroke } of DRAWN[mark]) {
      const line = new Path2D(drawnAs);
      if (fill !== undefined) {
        context.fillStyle = palette[fill];
        context.fill(line);
      }
      if (stroke !== undefined) {
        context.strokeStyle = palette[stroke];
        context.stroke(line);
      }
    }
    context.restore();
  }
}
