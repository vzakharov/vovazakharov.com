import type { Look } from '@/island/shared/play';

import type { Painter, PainterParams } from './painter';
import { realPainter } from './real/real-painter';
import { type ThreePainter, threePainter } from './three-painter';
import type { TileStore } from './tile-store';
import type { TileView } from './tile-view';

/** One painter on its canvas, and the view of the tiles it holds. */
export type Mounted = {
  readonly canvas: HTMLCanvasElement;
  readonly painter: Painter;
  /** The painter, when it is three.js's. */
  readonly three: ThreePainter | null;
  readonly view: TileView;
  /** Whether the painter is ready to take tiles and draw. */
  up: boolean;
};

/**
 * A painter for `look` on a fresh canvas in `host` — three.js for its looks,
 * raw WebGPU for the real one — with `viewOf` its tiles; not yet up.
 */
export function mountPainter(
  host: HTMLElement,
  look: Look,
  params: PainterParams,
  viewOf: (held: TileStore) => TileView,
): Mounted {
  const canvas = host.ownerDocument.createElement('canvas');
  // The keys are read off `host`, and reach it from whichever canvas has the focus.
  canvas.tabIndex = 0;
  host.append(canvas);
  const three =
    look === 'real' ? null : threePainter(canvas, { ...params, look });
  const painter = three ?? realPainter(canvas, params);
  return { canvas, painter, three, up: false, view: viewOf(painter.tiles) };
}

export const unmount = ({ canvas, painter, view }: Mounted) => {
  view.dispose();
  painter.dispose();
  canvas.remove();
};
