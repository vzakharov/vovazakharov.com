import { pick } from '@/kernel/shared/lib/collections';

import {
  type FrameCounts,
  type Staged,
  startStage,
} from '@/island/shared/frame';
import { R, unit } from '@/island/shared/globe';
import type { RiverNetwork } from '@/island/entities/terrain';

import { lampsAt } from '../../lib/lamps';
import { latticeShift } from '../../lib/lattice-shift';
import type { TreeGround } from '../../model/tree-placing';
import type { Painter, PainterParams } from '../painter';
import { tileStore } from '../tile-store';
import { landTiles } from './land-tiles';
import { realLayers } from './layers';
import { lodgedTiles } from './tile-tenants';

/** Device pixels a CSS pixel at most: a laptop's full density. */
const MAX_PIXEL_RATIO = 2;

/**
 * Tiles taken in a frame of free flight: each is two buffers made and
 * written, and a view settling brings dozens at once.
 */
const TILES_A_FRAME = 8;

/**
 * The island drawn in WebGPU itself on `canvas`, with no three.js under it:
 * a stage of layers, the land's tiles among them.
 */
export function realPainter(
  canvas: HTMLCanvasElement,
  { play, world, onError }: PainterParams,
): Painter {
  let shift = latticeShift(world);
  const land = landTiles(() => shift);
  let ground: TreeGround | null = null;
  let rivers: RiverNetwork | null = null;
  let stills = 0;
  const tiles = lodgedTiles(land.surfaces, {
    ground: () => ground,
    rivers: () => rivers,
    stills: () => stills,
  });
  let staged: Staged | null = null;
  let disposed = false;
  let counts: Readonly<FrameCounts> | undefined;
  return {
    ready: startStage(canvas, realLayers(land.layer, tiles), { onError }).then(
      (made) => {
        if (disposed) made.dispose();
        else staged = made;
      },
    ),
    tiles: tileStore(tiles.surfaces),
    tilesAFrame: TILES_A_FRAME,
    resize: (width, height, ratio) => {
      const pixels = Math.min(ratio, MAX_PIXEL_RATIO);
      staged?.resize(width * pixels, height * pixels);
    },
    paint: ({ pose, height, heavens, stepped }) => {
      if (staged === null) return;
      const zenith = unit(pose.position);
      counts = staged.render({
        eye: pose.position,
        zenith,
        // Over the sea, where the shot's `height` is over the eye's floor.
        height: Math.hypot(...pose.position) - R,
        ...pick(pose, 'forward', 'up', 'fov'),
        ...heavens,
        ...lampsAt(heavens, zenith, height),
        seconds: play ? stepped : Date.now() / 1000,
        viewport: pick(canvas, 'width', 'height'),
      });
    },
    setWorld: (next) => {
      shift = latticeShift(next);
    },
    setGround: (next) => {
      ground = next;
    },
    setRivers: (next) => {
      rivers = next;
    },
    settled: () => {
      stills += 1;
    },
    backend: () => 'webgpu',
    counts: () => counts,
    dispose: () => {
      disposed = true;
      staged?.dispose();
      staged = null;
    },
  };
}
