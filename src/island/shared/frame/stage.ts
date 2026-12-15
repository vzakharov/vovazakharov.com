import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, WithOnError } from '@/kernel/shared/typings';

import { DEPTH_FORMAT, SCENE_FORMAT } from '@/gpu/shared/frame';

import { AIR_GROUP, createAirTables, daylightWhite } from '@/nature/shared/air';

import { R } from '@/island/shared/globe';

import { FRAME_BLOCK_BYTES, packFrame } from './frame-block';
import type {
  FrameCounts,
  FrameView,
  Layer,
  LayerMaker,
  PassShape,
  Stage,
} from './layer';
import { frameLens } from './lens';
import { reflectionOn } from './reflection';
import { SHADE_FORMAT, SHADE_MAP } from './shade-map';

/**
 * The sun's irradiance above the air on a face square to it, which every
 * radiance in the scene's target is scaled by: a white matte face there shows
 * 8, and the lens exposes for that.
 */
const SUNLIGHT = 8 * Math.PI;
/** `SUNLIGHT` in each channel, white-balanced as `daylightWhite` says. */
const [WHITE_R, WHITE_G, WHITE_B] = daylightWhite();
const SUN_ABOVE = [
  SUNLIGHT * WHITE_R,
  SUNLIGHT * WHITE_G,
  SUNLIGHT * WHITE_B,
] as const;
/** Samples a pixel of the targets, resolved before the frame is presented. */
const SAMPLES = 4;

const SCENE: PassShape = {
  format: SCENE_FORMAT,
  depthFormat: DEPTH_FORMAT,
  samples: SAMPLES,
};

/** A stage with its layers on it, drawing frames onto its canvas. */
export type Staged = CanDispose & {
  /** Sizes the canvas and the targets, device pixels. */
  readonly resize: (width: number, height: number) => void;
  /** Draws `view` through every layer, and returns what the frame cost. */
  readonly render: (view: FrameView) => Readonly<FrameCounts>;
};

type Targets = {
  readonly colour: GPUTexture;
  readonly resolved: GPUTexture;
  readonly depth: GPUTexture;
  readonly views: {
    readonly colour: GPUTextureView;
    readonly resolved: GPUTextureView;
    readonly depth: GPUTextureView;
  };
};

/** Below the lowest cloud base. Above it clouds must occlude the water. */
const REFLECT_BELOW = 400;

/**
 * A WebGPU device on `canvas` and each of `makers`' layers built on it, drawn
 * in that order into one multisampled HDR target with a reverse-Z float
 * depth, under the planet's air, then shown through the lens. Rejects where
 * the browser has no adapter to give; a device lost later, or an error no scope caught, goes to `onError`.
 */
export async function startStage(
  canvas: HTMLCanvasElement,
  makers: readonly LayerMaker[],
  { onError }: WithOnError,
): Promise<Staged> {
  const adapter = await navigator.gpu.requestAdapter();
  if (adapter === null) throw new Error('WebGPU: no adapter');
  const device = await adapter.requestDevice();
  let disposed = false;
  device.addEventListener('uncapturederror', ({ error }) => {
    onError(new Error(`WebGPU: ${error.message}`));
  });
  device.lost.then(
    ({ message }) => {
      if (!disposed) onError(new Error(`WebGPU device lost: ${message}`));
    },
    (error: unknown) => {
      onError(error instanceof Error ? error : new Error(String(error)));
    },
  );
  const context = canvas.getContext('webgpu');
  if (context === null) throw new Error('WebGPU: no canvas context');
  const screenFormat = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format: screenFormat, alphaMode: 'opaque' });

  const block = {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform' },
  } as const;
  const blockLayout = device.createBindGroupLayout({
    label: 'frame block',
    entries: [block],
  });
  const frameLayout = device.createBindGroupLayout({
    label: 'frame',
    entries: [
      block,
      {
        binding: 1,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { viewDimension: '2d-array' },
      },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  // A new texture is all zeros: no cloud over anything until a layer bakes
  // the map.
  const shade = device.createTexture({
    label: 'cloud shade',
    size: [SHADE_MAP.texels, SHADE_MAP.texels, 2],
    format: SHADE_FORMAT,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const shadeView = shade.createView({ dimension: '2d-array' });
  const shadeFilter = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });
  const counts: FrameCounts = { draws: 0, uploads: 0, uploadBytes: 0 };
  const air = createAirTables(device, R);
  const frameGroup = (buffer: GPUBuffer, label: string) =>
    device.createBindGroup({
      label,
      layout: frameLayout,
      entries: [
        { binding: 0, resource: { buffer } },
        { binding: 1, resource: shadeView },
        { binding: 2, resource: shadeFilter },
      ],
    });
  const reflection = reflectionOn(device);
  const stage: Stage = {
    reflectionLayout: reflection.layout,
    device,
    scene: SCENE,
    frameLayout,
    blockLayout,
    frameGroup,
    shadeTargets: [0, 1].map((layer) =>
      shade.createView({
        dimension: '2d',
        baseArrayLayer: layer,
        arrayLayerCount: 1,
      }),
    ),
    airLayout: air.layout,
    airGroup: air.group,
    counts,
  };
  const layers = makers.flatMap((make): Layer[] => {
    const layer = make(stage);
    return layer === null ? [] : [layer];
  });
  const lens = frameLens(device, screenFormat);
  const banks = layers.filter((layer) => layer.water !== true);
  const waters = layers.filter((layer) => layer.water === true);

  let targets: Targets | null = null;
  let mirror: ReturnType<typeof reflection.forScene> | null = null;
  const dropTargets = () => {
    mirror?.dispose();
    mirror = null;
    targets?.colour.destroy();
    targets?.resolved.destroy();
    targets?.depth.destroy();
    targets = null;
  };
  const targetsFor = (width: number, height: number): Targets => {
    if (targets?.colour.width === width && targets.colour.height === height) {
      return targets;
    }
    dropTargets();
    const size = [width, height];
    const colour = device.createTexture({
      label: 'hdr',
      size,
      format: SCENE_FORMAT,
      sampleCount: SAMPLES,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const resolved = device.createTexture({
      label: 'hdr resolved',
      size,
      format: SCENE_FORMAT,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const depth = device.createTexture({
      label: 'depth',
      size,
      format: DEPTH_FORMAT,
      sampleCount: SAMPLES,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    targets = {
      colour,
      resolved,
      depth,
      views: {
        colour: colour.createView(),
        resolved: resolved.createView(),
        depth: depth.createView(),
      },
    };
    return targets;
  };

  const buffer = device.createBuffer({
    label: 'frame',
    size: FRAME_BLOCK_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const group = frameGroup(buffer, 'frame');
  const draw = (
    encoder: GPUCommandEncoder,
    views: Targets['views'],
    view: FrameView,
    phase: 'scene' | 'banks' | 'water',
  ) => {
    const keep = phase === 'banks';
    const load = phase === 'water' ? 'load' : 'clear';
    const pass = encoder.beginRenderPass({
      label: phase,
      colorAttachments: [
        {
          view: views.colour,
          ...(keep ? {} : { resolveTarget: views.resolved }),
          clearValue: [0, 0, 0, 1],
          loadOp: load,
          storeOp: keep ? 'store' : 'discard',
        },
      ],
      depthStencilAttachment: {
        view: views.depth,
        depthClearValue: 0,
        depthLoadOp: load,
        depthStoreOp: keep ? 'store' : 'discard',
      },
    });
    pass.setBindGroup(0, group);
    pass.setBindGroup(AIR_GROUP, air.group);
    const ordered = phase === 'scene' ? layers : keep ? banks : waters;
    for (const layer of ordered) {
      if (layer.water === true)
        pass.setBindGroup(
          3,
          phase === 'water' && mirror ? mirror.group : reflection.empty,
        );
      layer.draw(pass, view, SCENE);
    }
    pass.end();
  };

  return {
    resize: (width, height) => {
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
    },
    render: (view) => {
      counts.draws = 0;
      counts.uploads = 0;
      counts.uploadBytes = 0;
      const encoder = device.createCommandEncoder({ label: 'frame' });
      air.refresh(encoder, {
        ...pick(view, 'sun'),
        up: view.zenith,
        height: Math.max(view.height, 0),
        light: SUN_ABOVE,
      });
      for (const layer of layers) layer.prepare?.(view, encoder);
      device.queue.writeBuffer(buffer, 0, packFrame(view));
      counts.uploads += 1;
      counts.uploadBytes += FRAME_BLOCK_BYTES;
      const { views, colour, depth } = targetsFor(canvas.width, canvas.height);
      if (view.height < REFLECT_BELOW && waters.length > 0) {
        mirror ??= reflection.forScene(colour, depth);
        draw(encoder, views, view, 'banks');
        mirror.capture(encoder);
        counts.draws += 1;
        draw(encoder, views, view, 'water');
      } else {
        draw(encoder, views, view, 'scene');
      }
      lens.show(
        encoder,
        views.resolved,
        canvas,
        context.getCurrentTexture().createView(),
        view.day,
      );
      device.queue.submit([encoder.finish()]);
      return counts;
    },
    dispose: () => {
      disposed = true;
      for (const layer of layers) layer.dispose();
      lens.dispose();
      air.dispose();
      shade.destroy();
      dropTargets();
      reflection.dispose();
      buffer.destroy();
      device.destroy();
    },
  };
}
