import type { CanDispose, WithOnError } from '@/kernel/shared/typings';

import { FRAME_BLOCK_BYTES, packFrame } from './frame-block';
import type { FrameCounts, FrameView, Layer, LayerMaker, Stage } from './layer';
import { presenter } from './present';

/**
 * The frame's colour target: linear radiance in the units `Lamps` states,
 * 1 being the screen's white at the presenter's exposure.
 */
const HDR_FORMAT: GPUTextureFormat = 'rgba16float';
const DEPTH_FORMAT: GPUTextureFormat = 'depth32float';
/** Samples a pixel of the targets, resolved before the frame is presented. */
const SAMPLES = 4;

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

/**
 * A WebGPU device on `canvas` and each of `makers`' layers built on it, drawn
 * in that order into one multisampled HDR target with a reverse-Z float
 * depth, then presented. Rejects where the browser has no adapter to give;
 * a device lost later, or an error no scope caught, goes to `onError`.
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

  const frameLayout = device.createBindGroupLayout({
    label: 'frame',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' },
      },
    ],
  });
  const frameBuffer = device.createBuffer({
    label: 'frame',
    size: FRAME_BLOCK_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const frameGroup = device.createBindGroup({
    label: 'frame',
    layout: frameLayout,
    entries: [{ binding: 0, resource: { buffer: frameBuffer } }],
  });
  const counts: FrameCounts = { draws: 0, uploads: 0, uploadBytes: 0 };
  const stage: Stage = {
    device,
    format: HDR_FORMAT,
    depthFormat: DEPTH_FORMAT,
    samples: SAMPLES,
    frameLayout,
    counts,
  };
  const layers = makers.flatMap((make): Layer[] => {
    const layer = make(stage);
    return layer === null ? [] : [layer];
  });
  const presents = presenter(device, screenFormat);

  let targets: Targets | null = null;
  const dropTargets = () => {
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
      format: HDR_FORMAT,
      sampleCount: SAMPLES,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    const resolved = device.createTexture({
      label: 'hdr resolved',
      size,
      format: HDR_FORMAT,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const depth = device.createTexture({
      label: 'depth',
      size,
      format: DEPTH_FORMAT,
      sampleCount: SAMPLES,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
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

  return {
    resize: (width, height) => {
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
    },
    render: (view) => {
      counts.draws = 0;
      counts.uploads = 1;
      counts.uploadBytes = FRAME_BLOCK_BYTES;
      device.queue.writeBuffer(frameBuffer, 0, packFrame(view));
      for (const layer of layers) layer.prepare?.(view);
      const { views } = targetsFor(canvas.width, canvas.height);
      const encoder = device.createCommandEncoder({ label: 'frame' });
      const pass = encoder.beginRenderPass({
        label: 'layers',
        colorAttachments: [
          {
            view: views.colour,
            resolveTarget: views.resolved,
            clearValue: [0, 0, 0, 1],
            loadOp: 'clear',
            storeOp: 'discard',
          },
        ],
        depthStencilAttachment: {
          view: views.depth,
          depthClearValue: 0,
          depthLoadOp: 'clear',
          depthStoreOp: 'discard',
        },
      });
      pass.setBindGroup(0, frameGroup);
      for (const layer of layers) layer.draw(pass, view);
      pass.end();
      presents.present(
        encoder,
        views.resolved,
        context.getCurrentTexture().createView(),
      );
      device.queue.submit([encoder.finish()]);
      return counts;
    },
    dispose: () => {
      disposed = true;
      for (const layer of layers) layer.dispose();
      presents.dispose();
      dropTargets();
      frameBuffer.destroy();
      device.destroy();
    },
  };
}
