/// <reference types="@webgpu/types" />

import type { CanDispose, WithHeight } from '@/kernel/shared/typings';

import { assemble, type Wgsl } from '@/gpu/shared/shader';

import { AIR_DAYLIGHT_BAKE } from './air-daylight-bake.shader.generated';
import { AIR_MANY_BAKE } from './air-many-bake.shader.generated';
import { AIR } from './air-medium';
import { AIR_REACH_BAKE } from './air-reach-bake.shader.generated';
import { AIR_SKY_BAKE } from './air-sky-bake.shader.generated';
import { AIR_THROUGH_BAKE } from './air-through-bake.shader.generated';

type Triple = readonly [number, number, number];

/**
 * What the air is lit and seen by in one frame, in the scene's own frame;
 * `height` is the eye's above the ground, metres.
 */
export type AirView = Readonly<WithHeight> & {
  /** Toward the sun, unit. */
  readonly sun: Triple;
  /** Straight up at the eye, unit. */
  readonly up: Triple;
  /** The sun's irradiance above the air on a face square to it, scene units. */
  readonly light: Triple;
};

/**
 * One planet's air as tables on the GPU. Three depend on the planet alone and
 * are drawn once: what the whole air keeps of a beam, the light scattered
 * more than once, and the sky's light on level ground. Two are drawn round
 * the eye — the sky, and the air between the eye and what it looks at — and
 * depend only on the eye's height and the sun's height in its sky, so a turn
 * of the head or of the planet under a fixed sun redraws nothing.
 */
export type AirTables = CanDispose & {
  /** The layout of the group `air-light.wgsl` declares, for a pipeline's `AIR_GROUP`. */
  readonly layout: GPUBindGroupLayout;
  readonly group: GPUBindGroup;
  /**
   * Points the tables at a frame's sun and eye, encoding a redraw of the two
   * round the eye when either has moved past what shows; says whether it did.
   */
  readonly refresh: (encoder: GPUCommandEncoder, view: AirView) => boolean;
};

const FORMAT = 'rgba16float';
/** Texels across, up and — the air round the eye — along a ray. */
const SIZES = {
  through: [256, 64, 1],
  many: [32, 32, 1],
  daylight: [64, 16, 1],
  sky: [192, 112, 1],
  reach: [64, 64, 32],
} as const;
const WORKGROUP = 8;

/** The floats of the `Air` struct in `air-shell.wgsl`. */
const AIR_FLOATS = 16;
/** A change of the sun's cosine to up that redraws the air round the eye: a hundredth of a degree at the horizon. */
const SUN_MOVED = 2e-4;
/** A change of the eye's height that does, as a share of that height past `NEAR_GROUND`. */
const HEIGHT_MOVED = 1 / 64;
const NEAR_GROUND = 16;

const dot = (a: Triple, b: Triple): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The level direction under the sun at the eye; any level one under a sun straight overhead. */
function sunwardOf(sun: Triple, up: Triple): Triple {
  const lift = dot(sun, up);
  const spare: Triple = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const from = 1 - lift * lift > 1e-10 ? sun : spare;
  const along = dot(from, up);
  const level = from.map((part, axis) => part - (up[axis] ?? 0) * along);
  const size = Math.hypot(...level);
  return [
    (level[0] ?? 0) / size,
    (level[1] ?? 0) / size,
    (level[2] ?? 0) / size,
  ];
}

export function createAirTables(
  device: GPUDevice,
  /** The planet's radius, metres. */
  ground: number,
): AirTables {
  const table = (size: Triple): GPUTexture =>
    device.createTexture({
      size,
      dimension: size[2] > 1 ? '3d' : '2d',
      format: FORMAT,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
    });
  const through = table(SIZES.through);
  const many = table(SIZES.many);
  const daylight = table(SIZES.daylight);
  const sky = table(SIZES.sky);
  const glow = table(SIZES.reach);
  const veil = table(SIZES.reach);
  const textures = [through, many, daylight, sky, glow, veil];

  const air = device.createBuffer({
    size: AIR_FLOATS * Float32Array.BYTES_PER_ELEMENT,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bilinear = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });

  /** A table's bake: the pipeline, and the group that binds `reads` then `writes` after the uniform. */
  const bake = (
    shader: Wgsl,
    entryPoint: string,
    reads: readonly GPUTexture[],
    writes: readonly GPUTexture[],
  ): ((encoder: GPUCommandEncoder) => void) => {
    const pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: {
        module: device.createShaderModule({ code: assemble([shader]) }),
        entryPoint,
      },
    });
    const resources: GPUBindingResource[] = [
      { buffer: air },
      ...(reads.length > 0 ? [bilinear] : []),
      ...[...reads, ...writes].map((texture) => texture.createView()),
    ];
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: resources.map((resource, binding) => ({ binding, resource })),
    });
    const [across = 1, up = 1] = [writes[0]?.width, writes[0]?.height].map(
      (texels) => Math.ceil((texels ?? 1) / WORKGROUP),
    );
    return (encoder) => {
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(across, up);
      pass.end();
    };
  };
  const once = [
    bake(AIR_THROUGH_BAKE, 'bakeThrough', [], [through]),
    bake(AIR_MANY_BAKE, 'bakeMany', [through], [many]),
    bake(AIR_DAYLIGHT_BAKE, 'bakeDaylight', [through, many], [daylight]),
  ];
  const roundEye = [
    bake(AIR_SKY_BAKE, 'bakeSky', [through, many], [sky]),
    bake(AIR_REACH_BAKE, 'bakeReach', [through, many], [glow, veil]),
  ];

  const floats = new Float32Array(AIR_FLOATS);
  const write = ({ sun, up, light }: AirView, height: number): void => {
    floats.set([...sun, height, ...up, ground, ...sunwardOf(sun, up)]);
    floats.set([height > AIR.top ? 1 : 2, ...light, dot(sun, up)], 11);
    device.queue.writeBuffer(air, 0, floats);
  };
  write({ sun: [0, 1, 0], up: [0, 1, 0], height: 0, light: [1, 1, 1] }, 0);
  const first = device.createCommandEncoder();
  for (const run of once) run(first);
  device.queue.submit([first.finish()]);

  const filtered: GPUTextureBindingLayout = { sampleType: 'float' };
  const stages =
    GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  const read = [through, daylight, sky, glow, veil];
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: stages, buffer: {} },
      { binding: 1, visibility: stages, sampler: {} },
      ...read.map((texture, index) => ({
        binding: index + 2,
        visibility: stages,
        texture: { ...filtered, viewDimension: texture.dimension },
      })),
    ],
  });
  const group = device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: { buffer: air } },
      { binding: 1, resource: bilinear },
      ...read.map((texture, index) => ({
        binding: index + 2,
        resource: texture.createView(),
      })),
    ],
  });

  /** The eye's height and the sun's cosine to up the air round the eye is drawn for. */
  let drawn: { height: number; lift: number } | undefined;
  return {
    layout,
    group,
    refresh: (encoder, view) => {
      const { height, sun, up } = view;
      const lift = dot(sun, up);
      const stale =
        drawn === undefined ||
        Math.abs(lift - drawn.lift) > SUN_MOVED ||
        Math.abs(height - drawn.height) >
          (drawn.height + NEAR_GROUND) * HEIGHT_MOVED;
      if (stale) drawn = { height, lift };
      write(view, drawn?.height ?? height);
      if (stale) for (const run of roundEye) run(encoder);
      return stale;
    },
    dispose: () => {
      for (const texture of textures) texture.destroy();
      air.destroy();
    },
  };
}
