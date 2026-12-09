import type { CanDispose, WithOnError } from '@/kernel/shared/typings';

import type { FrameCounts, Heavens } from '@/island/shared/frame';
import type { Elevated } from '@/island/shared/globe';
import type { RiverNetwork } from '@/island/entities/terrain';
import type { poseOf } from '@/island/features/eye';

import type { BeltTable } from '../lib/climate-belts';
import type { InWorld } from '../lib/place-hash';
import type { Dropped } from '../lib/without';
import type { TreeGround } from '../model/tree-placing';
import type { TileStore } from './tile-store';

/**
 * What a world's field gives a painter: the ground its cover stands on and
 * its rivers, each none while the field is on the way.
 */
export type Land = readonly [
  ground: TreeGround | null,
  rivers: RiverNetwork | null,
];

/** One frame to draw: where the eye is, and the sky over it. */
type Shot = Elevated & {
  readonly pose: ReturnType<typeof poseOf>;
  readonly heavens: Heavens;
  /** Seconds the frames have stepped. */
  readonly stepped: number;
};

export type PainterParams = WithOnError &
  InWorld & {
    readonly play: boolean;
    readonly dropped: Dropped;
    /** Draws the scene's frame again, for a change that shows only once drawn. */
    readonly redraw: () => void;
  };

/** What comes up in its own time, and says what it draws with once up. */
export type Started = CanDispose & {
  /** Resolves once it can draw: a painter with tiles to take, a scene with its first frame drawn. */
  readonly ready: Promise<void>;
  /** `'webgpu'` or `'webgl2'`, once ready. */
  readonly backend: () => string;
};

/**
 * What draws the island onto one canvas: the scene decides where the eye is,
 * which tiles it sees and when a frame is due, and a painter holds everything
 * of one renderer. A painter owns its canvas's context for good, so the scene
 * gives each a canvas of its own.
 */
export type PaintsTiles = Started & {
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
  /** The world changed, for a painter that draws anything by its name. */
  readonly setWorld?: (world: string) => void;
  /** The world's land, for a painter that draws cover or rivers. */
  readonly setLand?: (...land: Land) => void;
  /** Every tile the eye selects is in hand and about to be drawn for a waiting placement; for a painter that acts on it. */
  readonly settled?: () => void;
};

/** A painter, which may colour its land by the world's climate. */
type Paints = PaintsTiles & {
  /** The world's climate belts, none while they are being solved; for a painter that colours the land by them. */
  readonly setBelts?: (belts: BeltTable | null) => void;
};

/** A painter, which may count what its frames cost. */
export type Painter = Paints & {
  /** What the last frame cost the GPU's queue, none before the first. */
  readonly counts?: () => Readonly<FrameCounts> | undefined;
};
