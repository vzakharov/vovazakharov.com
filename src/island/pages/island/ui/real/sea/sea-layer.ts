import { COVER } from '@/gpu/shared/frame';
import { assemble } from '@/gpu/shared/shader';

import { CASCADES, createWaveField, SEAS } from '@/nature/shared/sea';
import { HOUR_SECONDS } from '@/nature/shared/swell';

import type { FrameView } from '@/island/shared/frame';
import { cross, northAt, R } from '@/island/shared/globe';

import type { RealLayerMaker } from '../tile-tenants';
import { PATCH_REPEAT, skewed } from './swell-patches';
import { SHEET_BUFFERS, tileSea } from './tile-sea';
import { TILE_SEA } from './tile-sea.shader.generated';

/** The block's floats before its anchors: eye, east, north. */
const ANCHORS_AT = 12;
const PATCH_ANCHORS_AT = ANCHORS_AT + 4 * CASCADES.length;
/**
 * The plan of the laying square to each of the planet's axes: the two axes
 * after it, in turn, as `planet-waves.wgsl` takes them.
 */
const PLANS = [
  [1, 2],
  [2, 0],
  [0, 1],
] as const;
const BLOCK_FLOATS = PATCH_ANCHORS_AT + 4 * PLANS.length;

/** `value` taken into `[0, period)`. */
const into = (value: number, period: number) =>
  ((value % period) + period) % period;

/** `view` as the sea's block holds it, written into `block`. */
function packSea(block: Float32Array, view: FrameView): void {
  const { height, zenith, eye } = view;
  const north = northAt(zenith);
  // In float64: the difference of the two squares is lost in a float32.
  block.set([R + height, 2 * R * height + height * height, 0, 0], 0);
  block.set([...cross(north, zenith), 0], 4);
  block.set([...north, 0], 8);
  for (const [index, { tileSide }] of CASCADES.entries()) {
    block.set(
      eye.map((along) => into(along, tileSide)),
      ANCHORS_AT + 4 * index,
    );
  }
  for (const [axis, [u, v]] of PLANS.entries()) {
    const [x, y] = skewed(eye[u], eye[v]);
    block.set(
      [into(x, PATCH_REPEAT), into(y, PATCH_REPEAT)],
      PATCH_ANCHORS_AT + 4 * axis,
    );
  }
}

/**
 * The sea of the real look: the wind's wave field brought to the frame's
 * moment, over each tile in hand a sheet that knows the bed under it, and the
 * sea's sphere behind them wherever nothing else has drawn.
 */
export const planetSeaLayer: RealLayerMaker = (stage, tiles) => {
  const { device, scene, frameLayout, airLayout, reflectionLayout, counts } =
    stage;
  const sheets = tileSea(stage);
  tiles.lodge(sheets.tenant);
  const field = createWaveField(device, SEAS);
  const compiled = device.createShaderModule({
    label: 'sea',
    code: assemble([COVER, TILE_SEA]),
  });
  const ownLayout = device.createBindGroupLayout({
    label: 'sea',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' },
      },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ...[2, 3].map((binding) => ({
        binding,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { viewDimension: '2d-array' as const },
      })),
    ],
  });
  const { format, depthFormat, samples } = scene;
  const layout = device.createPipelineLayout({
    bindGroupLayouts: [frameLayout, ownLayout, airLayout, reflectionLayout],
  });
  const targets = format === null ? [] : [{ format }];
  const depthStencil: GPUDepthStencilState = {
    format: depthFormat,
    depthWriteEnabled: true,
    depthCompare: 'greater',
  };
  const sphere = device.createRenderPipeline({
    label: 'sea sphere',
    layout,
    vertex: { module: compiled, entryPoint: 'coverVertex' },
    fragment: { module: compiled, entryPoint: 'seaSphereFragment', targets },
    // At the far plane, where it passes only what nothing has drawn on.
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: false,
      depthCompare: 'greater-equal',
    },
    multisample: { count: samples },
  });
  const sheet = device.createRenderPipeline({
    label: 'sea sheets',
    layout,
    vertex: {
      module: compiled,
      entryPoint: 'tileSeaVertex',
      buffers: SHEET_BUFFERS,
    },
    fragment: { module: compiled, entryPoint: 'tileSeaFragment', targets },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw',
      cullMode: 'back',
    },
    depthStencil,
    multisample: { count: samples },
  });
  const block = new Float32Array(BLOCK_FLOATS);
  const blockBuffer = device.createBuffer({
    label: 'sea block',
    size: block.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const group = device.createBindGroup({
    label: 'sea',
    layout: ownLayout,
    entries: [
      { binding: 0, resource: { buffer: blockBuffer } },
      {
        binding: 1,
        resource: device.createSampler({
          addressModeU: 'repeat',
          addressModeV: 'repeat',
          magFilter: 'linear',
          minFilter: 'linear',
          mipmapFilter: 'linear',
          maxAnisotropy: 16,
        }),
      },
      { binding: 2, resource: field.slope },
      { binding: 3, resource: field.moment },
    ],
  });

  let computed: number | undefined;
  return {
    water: true,
    prepare: (view, encoder) => {
      const seconds = into(view.seconds, HOUR_SECONDS);
      if (computed !== seconds) {
        field.run(encoder, { seconds });
        computed = seconds;
      }
      packSea(block, view);
      device.queue.writeBuffer(blockBuffer, 0, block);
      counts.uploads += 1;
      counts.uploadBytes += block.byteLength;
      sheets.prepare();
    },
    draw: (pass, _view, shape) => {
      if (shape !== scene) return;
      pass.setBindGroup(1, group);
      pass.setPipeline(sheet);
      sheets.draw(pass, shape);
      pass.setPipeline(sphere);
      pass.draw(3);
      counts.draws += 1;
    },
    dispose: () => {
      field.dispose();
      sheets.dispose();
      blockBuffer.destroy();
    },
  };
};
