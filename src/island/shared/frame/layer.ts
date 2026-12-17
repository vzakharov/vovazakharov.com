import type { CanDispose, Sized, Timed } from '@/kernel/shared/typings';

import type { Elevated, Vec3 } from '@/island/shared/globe';

import type { Lens } from './projection';

/** A colour's channels, linear, in the frame's radiance units. */
type Radiance = readonly [number, number, number];

/**
 * What lights the ground under the eye, each a colour times its strength, so
 * a surface of albedo `a` facing a lamp squarely returns `a / π` of it: the
 * sun and the moon per unit of what each lays on a surface square to it, the
 * sky's fill from overhead and the ground's from below.
 */
export type Lamps = {
  readonly sun: Radiance;
  readonly moon: Radiance;
  readonly sky: Radiance;
  readonly ground: Radiance;
};

/** A colour, linear, and the strength it is laid at. */
type Fill = { readonly colour: Radiance; readonly strength: number };

/**
 * How the sky's fill turns from night to day with the sun, so a shader takes
 * it at the place it lights rather than at the eye: daylight eases from 0 to
 * 1 as the sine of the sun's elevation climbs from `below` to `above`, and
 * the fill's colour and strength go from `night`'s to `day`'s with it.
 */
export type SkyFill = {
  readonly below: number;
  readonly above: number;
  readonly day: Fill;
  readonly night: Fill;
};

/** A unit vector toward the sun. */
export type Sunlit = { readonly sun: Vec3 };

/** The sun and the full moon opposite it, each a unit vector toward it. */
export type Heavens = Sunlit & { readonly moon: Vec3 };

/** Where the eye is from the planet's centre, metres. */
export type Eyed = { readonly eye: Vec3 };

/**
 * Where and when a frame is seen: the eye, its height over the sea's level,
 * and the frame's clock — the wall's, or under play the stepped one.
 */
export type Situated = Eyed & Elevated & Readonly<Timed>;

/** Where and when a frame is seen, and where the sun stands then. */
export type SunlitMoment = Situated & Sunlit;

/** Unit vector from the planet's centre through the eye. */
export type WithZenith = { readonly zenith: Vec3 };

/**
 * One frame as every layer is told it, in world metres on the planet's axes.
 * The camera sits at the origin of what the GPU sees: `eye` is where that
 * origin lies from the planet's centre, in float64, and a layer subtracts it
 * on the CPU from whatever it places, so only the small remainder is ever a
 * float32.
 */
export type FrameView = Situated &
  Lens &
  Heavens &
  WithZenith & {
    readonly lamps: Lamps;
    readonly skyFill: SkyFill;
    /** How much it is day under the eye: 1 by day, 0 by night. */
    readonly day: number;
    /** The target's size, device pixels. */
    readonly viewport: Sized;
  };

/** What a frame cost the GPU's queue, counted by the layers as they draw. */
export type FrameCounts = {
  /** Draw calls issued. */
  draws: number;
  /** Buffer writes queued, and the bytes in them. */
  uploads: number;
  uploadBytes: number;
};

/**
 * The targets of one pass of a frame, which a pipeline drawing in that pass
 * is built against. A stage keeps one object a pass for its lifetime, so a
 * layer tells passes apart, and keys its pipelines, by identity.
 */
export type PassShape = {
  /**
   * The colour target's format — linear radiance, alpha unused; none in a
   * pass that keeps depth alone, whose pipelines have no fragment stage.
   */
  readonly format: GPUTextureFormat | null;
  /** The depth target's format: reverse-Z, 1 at the near plane, 0 at infinity. */
  readonly depthFormat: GPUTextureFormat;
  readonly samples: number;
};

/**
 * What a layer builds its pipelines against: the device, the frame's passes,
 * the frame block, bound as group 0 of every pipeline (`FRAME_BLOCK`
 * declares it in WGSL), and the planet's air, bound as group `AIR_GROUP` of
 * every pass for a pipeline that puts `airLayout` there (`AIR_LIGHT` declares
 * it, and `air-lit.wgsl` lights a matte surface by it). Group 1 is the
 * layer's own.
 */
export type Stage = {
  readonly device: GPUDevice;
  /** The pass the eye sees: every layer into one HDR target and its depth. */
  readonly scene: PassShape;
  /**
   * Group 0: the frame block, and the cloud shade map `shade.wgsl` reads
   * (`frameGroup` binds both over a block of the layer's own).
   */
  readonly frameLayout: GPUBindGroupLayout;
  readonly frameGroup: (block: GPUBuffer, label: string) => GPUBindGroup;
  /** Group 0 for the pass that bakes the shade map: the block alone. */
  readonly blockLayout: GPUBindGroupLayout;
  /**
   * The shade map's two squares, near and far, each a target the layer that
   * owns the clouds bakes in its `prepare`, `SHADE_FORMAT` texels: in r the
   * optical depth of the cloud straight over each column, in g the height
   * it stands at, metres. Until it does, nothing shades anything.
   */
  readonly shadeTargets: readonly GPUTextureView[];
  readonly airLayout: GPUBindGroupLayout;
  readonly waterLayout: (own: GPUBindGroupLayout) => GPUPipelineLayout;
  /**
   * The air's group itself, refreshed before any layer's `prepare`: for a pass
   * a layer encodes there on targets of its own.
   */
  readonly airGroup: GPUBindGroup;
  readonly counts: FrameCounts;
};

/**
 * One thing the frame is made of — the land, the sea, the sky — owning its
 * pipelines and buffers. Each frame the stage calls `prepare` on every layer
 * with the eye's view and the frame's encoder, where a layer writes its
 * buffers (counting each write in `stage.counts`) and encodes any pass of its
 * own that the frame's passes read; then, for each pass of the frame, it
 * opens the pass on its targets, binds as group 0 a frame block of that pass's own and calls
 * `draw` on each layer in order, with the pass's shape and the view its block
 * was packed from. Only the lens differs between a frame's views — `forward`,
 * `up`, `fov` and so the block's `viewProjection` and screen axes: `eye` is
 * the same in all of them, so what a layer placed about the eye in `prepare`
 * holds for every pass. A layer returns at once from a pass it has nothing
 * in. One that writes depth writes the reverse-Z depth of what it draws
 * (`near / view depth`), tests it `greater`, and leaves the pass's group 0
 * and the air's bound.
 */
export type Layer = CanDispose & {
  /** Draw after the reflected scene is captured when the eye is low. */
  readonly water?: boolean;
  readonly prepare?: (view: FrameView, encoder: GPUCommandEncoder) => void;
  readonly draw: (
    pass: GPURenderPassEncoder,
    view: FrameView,
    into: PassShape,
  ) => void;
};

/**
 * The pipeline a layer draws with in each pass, built by `make` the first
 * time the pass is met.
 */
export function pipelinesBy(
  make: (shape: PassShape) => GPURenderPipeline,
): (shape: PassShape) => GPURenderPipeline {
  const made = new Map<PassShape, GPURenderPipeline>();
  return (shape) => {
    const known = made.get(shape);
    if (known !== undefined) return known;
    const pipeline = make(shape);
    made.set(shape, pipeline);
    return pipeline;
  };
}

/** Builds a layer on `stage`; none when the layer has nothing to draw yet. */
export type LayerMaker = (stage: Stage) => Layer | null;
