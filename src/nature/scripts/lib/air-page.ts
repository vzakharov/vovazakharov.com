/// <reference types="@webgpu/types" />
/**
 * The page `air-frames.ts` drives: the air's tables on the browser's WebGPU
 * device and one full-screen pass reading them. Bundled by esbuild into one
 * inline script; runs in the browser only.
 *
 * It sets `shoot`, `probe`, `build` and `cost` on the global, and `ready`
 * once they exist.
 */

import type { WithHeight } from '@/kernel/shared/typings';

import { assemble } from '@/gpu/shared/shader';

import {
  AIR_GROUP,
  type AirTables,
  type AirView,
  createAirTables,
} from '@/nature/shared/air';

import { AIR_SHOT } from './air-shot.shader.generated';

/** The lenses `air-shot.wgsl` draws through, by its `SHOT_…` numbers. */
const KINDS = { dome: 0, panorama: 1, ridges: 2 } as const;

/** A frame's planet, sun and film. */
export type Lit = {
  /** The planet's radius, metres. */
  readonly ground: number;
  /** The sun's elevation above level at the eye, degrees. */
  readonly sun: number;
  /** The sun's irradiance above the air, in the film's units. */
  readonly light: number;
  readonly exposure: number;
};

/** One frame: where the eye and the sun are, and the lens. */
export type Shot = Lit &
  // The eye's height above the ground, metres.
  Readonly<WithHeight> & {
    readonly kind: keyof typeof KINDS;
    /** The frame's size, pixels. */
    readonly size: readonly [number, number];
    /** The lens's own two angles, radians; `air-shot.wgsl` says which. */
    readonly lens: readonly [number, number];
    /** The ridges' distances, metres. */
    readonly ridges: readonly [number, number, number, number];
  };

const PROBE_FORMAT = 'rgba32float';

const adapter = await navigator.gpu.requestAdapter();
if (!adapter) throw new Error('air-page: no WebGPU adapter');
const device = await adapter.requestDevice();
// A shader or a binding the device refuses draws black and throws nothing.
device.addEventListener('uncapturederror', ({ error }) => {
  reportError(new Error(error.message));
});
const canvas = document.createElement('canvas');
Object.assign(document.body.style, { margin: '0', background: '#000' });
canvas.style.display = 'block';
document.body.append(canvas);
const context = canvas.getContext('webgpu');
if (!context) throw new Error('air-page: no WebGPU canvas');
const screen = navigator.gpu.getPreferredCanvasFormat();
context.configure({ device, format: screen, alphaMode: 'opaque' });

const shotLayout = device.createBindGroupLayout({
  entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: {} }],
});
/** The bytes of the `Shot` struct in `air-shot.wgsl`. */
const SHOT_BYTES = 48;
const shotBuffer = device.createBuffer({
  size: SHOT_BYTES,
  usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
});
const shotGroup = device.createBindGroup({
  layout: shotLayout,
  entries: [{ binding: 0, resource: { buffer: shotBuffer } }],
});
const shader = device.createShaderModule({ code: assemble([AIR_SHOT]) });

/** A planet's tables and the pipelines that read them, one planet at a time. */
type Planet = ReturnType<typeof planetOf>;
function planetOf(ground: number) {
  const tables: AirTables = createAirTables(device, ground);
  // The air's group is the pipeline's last; the empty one fills the gap below it.
  const empty = device.createBindGroupLayout({ entries: [] });
  const layout = device.createPipelineLayout({
    bindGroupLayouts: Array.from({ length: AIR_GROUP + 1 }, (_, group) =>
      group === 0 ? shotLayout : group === AIR_GROUP ? tables.layout : empty,
    ),
  });
  const pipeline = (entryPoint: string, format: GPUTextureFormat) =>
    device.createRenderPipeline({
      layout,
      vertex: { module: shader, entryPoint: 'shotCorner' },
      fragment: { module: shader, entryPoint, targets: [{ format }] },
    });
  return {
    ground,
    tables,
    empty: device.createBindGroup({ layout: empty, entries: [] }),
    film: pipeline('shotFilm', screen),
    probe: pipeline('shotProbe', PROBE_FORMAT),
  };
}
let planet: Planet | undefined;

const viewOf = ({ sun, height, light }: Shot): AirView => {
  const lift = (sun * Math.PI) / 180;
  return {
    sun: [Math.cos(lift), Math.sin(lift), 0],
    up: [0, 1, 0],
    height,
    light: [light, light, light],
  };
};

/** Encodes `shot` into `target` through `pipeline`, redrawing the tables it reads. */
function draw(
  shot: Shot,
  target: GPUTextureView,
  pick: (planet: Planet) => GPURenderPipeline,
): GPUCommandBuffer {
  if (planet?.ground !== shot.ground) {
    planet?.tables.dispose();
    planet = planetOf(shot.ground);
  }
  const data = new ArrayBuffer(SHOT_BYTES);
  new Float32Array(data).set([...shot.size, 0, shot.exposure]);
  new Uint32Array(data)[2] = KINDS[shot.kind];
  new Float32Array(data).set([...shot.lens, 0, 0, ...shot.ridges], 4);
  device.queue.writeBuffer(shotBuffer, 0, data);
  const encoder = device.createCommandEncoder();
  planet.tables.refresh(encoder, viewOf(shot));
  const pass = encoder.beginRenderPass({
    colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store' }],
  });
  pass.setPipeline(pick(planet));
  pass.setBindGroup(0, shotGroup);
  for (let group = 1; group < AIR_GROUP; group++) {
    pass.setBindGroup(group, planet.empty);
  }
  pass.setBindGroup(AIR_GROUP, planet.tables.group);
  pass.draw(3);
  pass.end();
  return encoder.finish();
}

const painted = async (): Promise<void> =>
  new Promise((shown) => {
    requestAnimationFrame(() => {
      shown();
    });
  });

/** Draws `shot` on the page, resolving once the browser has shown it. */
async function shoot(shot: Shot): Promise<true> {
  [canvas.width, canvas.height] = shot.size;
  canvas.style.width = `${String(shot.size[0])}px`;
  canvas.style.height = `${String(shot.size[1])}px`;
  const frame = context?.getCurrentTexture().createView();
  if (!frame) throw new Error('air-page: no frame to draw on');
  device.queue.submit([draw(shot, frame, ({ film }) => film)]);
  await device.queue.onSubmittedWorkDone();
  await painted();
  await painted();
  return true;
}

/** The clear sky's radiance over `shot.size`'s grid of directions, row by row, red green blue. */
async function probe(shot: Shot): Promise<number[]> {
  const [width, height] = shot.size;
  const target = device.createTexture({
    size: [width, height],
    format: PROBE_FORMAT,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });
  const bytesPerRow = Math.ceil((width * 16) / 256) * 256;
  const buffer = device.createBuffer({
    size: bytesPerRow * height,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  device.queue.submit([draw(shot, target.createView(), (made) => made.probe)]);
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow }, [
    width,
    height,
  ]);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const floats = new Float32Array(buffer.getMappedRange());
  const sky: number[] = [];
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const at = (row * bytesPerRow) / 4 + column * 4;
      sky.push(floats[at] ?? 0, floats[at + 1] ?? 0, floats[at + 2] ?? 0);
    }
  }
  buffer.unmap();
  buffer.destroy();
  target.destroy();
  return sky;
}

/** The milliseconds a planet's own three tables take on this device, pipelines included. */
async function build(ground: number): Promise<number> {
  planet?.tables.dispose();
  planet = undefined;
  await device.queue.onSubmittedWorkDone();
  const from = performance.now();
  const built = planetOf(ground);
  await device.queue.onSubmittedWorkDone();
  const taken = performance.now() - from;
  held(built);
  return taken;
}

function held(built: Planet): void {
  planet = built;
}

/**
 * The milliseconds a redraw of the air round the eye takes on this device,
 * submit to done, each of `shots` moving the eye or the sun on the planet
 * `build` made.
 */
async function cost(shots: readonly Shot[]): Promise<number[]> {
  const scratch = device.createTexture({
    size: [8, 8],
    format: PROBE_FORMAT,
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });
  const timed = async ([shot, ...rest]: readonly Shot[]): Promise<number[]> => {
    if (!shot) return [];
    const commands = draw(shot, scratch.createView(), (made) => made.probe);
    await device.queue.onSubmittedWorkDone();
    const from = performance.now();
    device.queue.submit([commands]);
    await device.queue.onSubmittedWorkDone();
    const taken = performance.now() - from;
    return [taken, ...(await timed(rest))];
  };
  const taken = await timed(shots);
  scratch.destroy();
  return taken;
}

Object.assign(globalThis, { shoot, probe, build, cost, ready: true });
