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

/** A unit vector toward the sun. */
export type Sunlit = { readonly sun: Vec3 };

/** The sun and the full moon opposite it, each a unit vector toward it. */
export type Heavens = Sunlit & { readonly moon: Vec3 };

/** Where the eye is from the planet's centre, metres. */
export type Eyed = { readonly eye: Vec3 };

/**
 * One frame as every layer is told it, in world metres on the planet's axes.
 * The camera sits at the origin of what the GPU sees: `eye` is where that
 * origin lies from the planet's centre, in float64, and a layer subtracts it
 * on the CPU from whatever it places, so only the small remainder is ever a
 * float32.
 */
export type FrameView = Eyed &
  Lens &
  Heavens &
  // The eye's height over the sea's level.
  Elevated &
  // The frame's clock: the wall's, or under play the stepped one.
  Readonly<Timed> & {
    /** Unit vector from the planet's centre through the eye. */
    readonly zenith: Vec3;
    readonly lamps: Lamps;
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
 * What a layer builds its pipelines against: the device, the formats and
 * sample count of the target every layer draws into, and the frame block,
 * bound as group 0 of every pipeline (`FRAME_BLOCK` declares it in WGSL).
 * Groups from 1 up are the layer's own.
 */
export type Stage = {
  readonly device: GPUDevice;
  /** The HDR colour target's format: linear radiance, alpha unused. */
  readonly format: GPUTextureFormat;
  /** The depth target's format: reverse-Z, 1 at the near plane, 0 at infinity. */
  readonly depthFormat: GPUTextureFormat;
  readonly samples: number;
  readonly frameLayout: GPUBindGroupLayout;
  readonly counts: FrameCounts;
};

/**
 * One thing the frame is made of — the land, the sea, the sky — owning its
 * pipelines and buffers. Each frame the stage calls `prepare` on every layer,
 * where a layer writes its buffers (counting each write in `stage.counts`),
 * then opens the one pass on the shared HDR and depth targets, binds the
 * frame block as group 0 and calls `draw` on each layer in order. A layer
 * that writes depth writes the reverse-Z depth of what it draws
 * (`near / view depth`), tests it `greater`, and leaves the pass's group 0
 * bound.
 */
export type Layer = CanDispose & {
  readonly prepare?: (view: FrameView) => void;
  readonly draw: (pass: GPURenderPassEncoder, view: FrameView) => void;
};

/** Builds a layer on `stage`; none when the layer has nothing to draw yet. */
export type LayerMaker = (stage: Stage) => Layer | null;
