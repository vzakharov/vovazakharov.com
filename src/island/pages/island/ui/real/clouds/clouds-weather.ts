import type { CanDispose } from '@/kernel/shared/typings';

import { assemble } from '@/gpu/shared/shader';

import { R } from '@/island/shared/globe';

import { CLOUDS_WEATHER } from './clouds-weather.shader.generated';

/** Texels a side of each face of the weather map: some 20 km a texel. */
const FACE = 512;
/** Texels a side of a workgroup of the bake. */
const WORKGROUP = 8;
/** The textures the map is held in: the amounts, the layers. */
const MAPS = ['amounts', 'layers'] as const;

/** The steady wind the field drifts east on at the equator, metres a second. */
const DRIFT = 10;
/** The field's own day, seconds, after which its drift comes round. */
const TURN = (2 * Math.PI * R) / DRIFT;
/** A cyclone's lives in one turn of the field. */
const STORM_LIVES = 8;
/** Seconds of the clock the map may lag by: its drift then is a texel's thirtieth. */
const STALE = 60;

/** The weather map, rebaked as the clock moves on. */
export type CloudWeather = CanDispose & {
  readonly views: readonly GPUTextureView[];
  /** Bakes the map for `seconds` into `encoder` if the last bake is stale. */
  readonly update: (encoder: GPUCommandEncoder, seconds: number) => void;
};

/**
 * The weather over the planet as `clouds-weather.wgsl` bakes it, in two
 * cube maps on `device`: baked whenever the clock has moved `STALE` seconds
 * from the last bake, which the field's slow drift and storms never show.
 */
export function cloudWeather(device: GPUDevice): CloudWeather {
  const storage = {
    access: 'write-only',
    format: 'rgba16float',
    viewDimension: '2d-array',
  } as const;
  const layout = device.createBindGroupLayout({
    label: 'cloud weather bake',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.COMPUTE,
        buffer: { type: 'uniform' },
      },
      ...MAPS.map((_, k) => ({
        binding: k + 1,
        visibility: GPUShaderStage.COMPUTE,
        storageTexture: storage,
      })),
    ],
  });
  const pipeline = device.createComputePipeline({
    label: 'cloud weather bake',
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
    compute: {
      module: device.createShaderModule({
        label: 'cloud weather bake',
        code: assemble([CLOUDS_WEATHER]),
      }),
      entryPoint: 'bakeWeather',
    },
  });
  const textures = MAPS.map((name) =>
    device.createTexture({
      label: `cloud weather ${name}`,
      size: [FACE, FACE, 6],
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }),
  );
  const block = device.createBuffer({
    label: 'cloud weather bake',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const group = device.createBindGroup({
    label: 'cloud weather bake',
    layout,
    entries: [
      { binding: 0, resource: { buffer: block } },
      ...textures.map((texture, k) => ({
        binding: k + 1,
        resource: texture.createView({ dimension: '2d-array' }),
      })),
    ],
  });
  const words = new ArrayBuffer(16);
  const size = new Uint32Array(words, 0, 1);
  const numbers = new Float32Array(words, 4, 3);
  size[0] = FACE;
  let baked: number | null = null;
  return {
    views: textures.map((texture) => texture.createView({ dimension: 'cube' })),
    update: (encoder, seconds) => {
      if (baked !== null && Math.abs(seconds - baked) < STALE) return;
      baked = seconds;
      const turned = (((seconds % TURN) + TURN) % TURN) / TURN;
      const drift = 2 * Math.PI * turned;
      numbers.set([turned * STORM_LIVES, Math.cos(drift), Math.sin(drift)]);
      device.queue.writeBuffer(block, 0, words);
      const pass = encoder.beginComputePass({ label: 'cloud weather bake' });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      const groups = Math.ceil(FACE / WORKGROUP);
      pass.dispatchWorkgroups(groups, groups, 6);
      pass.end();
    },
    dispose: () => {
      for (const texture of textures) texture.destroy();
      block.destroy();
    },
  };
}
