/// <reference types="@webgpu/types" />

import type { SeenOnScreen } from '@/nature/shared/lib/seen';

import type { Vignetted } from '@/cube/entities/theme';
import type { Glow } from '@/cube/features/player';

import type { Absorbed } from './absorption';
import type { Firelit } from './firelight';
import type { OutsideLens } from './outside-lens';

/** The floats of `lens-stage.wgsl`'s `Uniforms`: a matrix and six vectors. */
const UNIFORM_FLOATS = 16 + 6 * 4;

/** The flame the viewer holds, by whose light too the frame is seen; null where there is none. */
export type HandLit = { handLight: Glow | null };

/** Both flames a frame is seen by: the nearest burning body's and the hand's. */
export type FlameLit = Firelit & HandLit;

/** What the viewer brings to a frame: the light of its flames, and how much of it they notice. */
export type SeenBy = FlameLit & Absorbed;

/**
 * What one pass's `Uniforms` hold, as `lens-stage.wgsl` lays them out; the
 * vignette is the drowsy eye's.
 */
type Framing = SeenOnScreen &
  SeenBy &
  Vignetted & {
    /** The outside's lens as set for the frame; null for a floor's. */
    outside: OutsideLens | null;
  };

/** `framing` as the floats of a `Uniforms`. */
export function uniformsOf({
  viewProjection,
  eye,
  seconds,
  hour,
  width,
  height,
  outside,
  vignette,
  absorbed,
  fire,
  handLight,
}: Framing): Float32Array<ArrayBuffer> {
  const data = new Float32Array(UNIFORM_FLOATS);
  data.set(viewProjection, 0);
  data.set([...eye, 1], 16);
  data.set([seconds, hour, width, height], 20);
  if (outside !== null) {
    data.set([outside.exposure, outside.eyelids, outside.indoors ?? 0], 24);
  }
  data.set([vignette, absorbed], 28);
  data.set(fire, 32);
  if (handLight !== null) data.set([...handLight.off, handLight.bright], 36);
  return data;
}

/** A buffer of `Uniforms` on `device`, and the group binding it by `layout`. */
export function createUniforms(
  device: GPUDevice,
  layout: GPUBindGroupLayout,
): { buffer: GPUBuffer; group: GPUBindGroup } {
  const buffer = device.createBuffer({
    size: UNIFORM_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const group = device.createBindGroup({
    layout,
    entries: [{ binding: 0, resource: { buffer } }],
  });
  return { buffer, group };
}
