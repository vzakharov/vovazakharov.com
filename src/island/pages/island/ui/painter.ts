import type { CanDispose, WithOnError } from '@/kernel/shared/typings';

import type { poseOf } from '@/island/features/eye';

import type { Heavens } from '../lib/day';
import type { Dropped } from '../lib/without';
import type { TreeGround } from '../model/tree-placing';
import type { TileStore } from './tile-store';

/** One frame to draw: where the eye is, and the sky over it. */
export type Shot = {
  readonly pose: ReturnType<typeof poseOf>;
  /** The eye's height over the sea, metres. */
  readonly height: number;
  readonly heavens: Heavens;
  /** Seconds the frames have stepped. */
  readonly stepped: number;
};

export type PainterParams = WithOnError & {
  readonly world: string;
  readonly play: boolean;
  readonly dropped: Dropped;
  /** Draws the scene's frame again, for a change that shows only once drawn. */
  readonly redraw: () => void;
};

/**
 * What draws the island onto one canvas: the scene decides where the eye is,
 * which tiles it sees and when a frame is due, and a painter holds everything
 * of one renderer. A painter owns its canvas's context for good, so the scene
 * gives each a canvas of its own.
 */
export type Painter = CanDispose & {
  /** Resolves once the painter can take tiles and draw. */
  readonly ready: Promise<void>;
  /** The tiles in hand, as this painter draws them; the scene's view fills and disposes it. */
  readonly tiles: TileStore;
  /**
   * Tiles the painter takes in a frame of free flight, so a burst of arrivals
   * never lands in one frame; a placement waiting on its tiles takes them all.
   */
  readonly tilesAFrame: number;
  /** Sizes the canvas to `width` by `height` CSS pixels at `ratio` device pixels each. */
  readonly resize: (width: number, height: number, ratio: number) => void;
  /** Draws `shot` with the pieces its `tiles` were last told to draw. */
  readonly paint: (shot: Shot) => void;
  /** `'webgpu'` or `'webgl2'`, once ready. */
  readonly backend: () => string;
  /** The world changed, for a painter that draws anything by its name. */
  readonly setWorld?: (world: string) => void;
  /** The ground the world's cover stands on, none while its field is on the way; for a painter that draws cover. */
  readonly setGround?: (ground: TreeGround | null) => void;
  /** Every tile the eye selects is in hand and about to be drawn for a waiting placement; for a painter that acts on it. */
  readonly settled?: () => void;
};
