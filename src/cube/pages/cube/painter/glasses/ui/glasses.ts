/// <reference types="@webgpu/types" />

import { asError } from '@/kernel/shared/lib/error-class';
import type { WithId } from '@/kernel/shared/typings';

import type { Grouped } from '@/gpu/shared/shader';

import { GLASS, type Glass } from '@/arcade/shared/glass';

import { type Glazing, meanLight, type WithWaking } from '../../../machines';
import {
  type Drawable,
  type Drawn,
  drawnOf,
  drawRuns,
  type Programs,
} from '../../programs';
import { compileGlass, type GlassProgram } from './glass-program';

/** A machine to be given pictures. */
type Glazed = WithId & Glazing;

export type WithGlasses = { glasses: Glasses };

/** The machines' live glasses on a stage. */
export type Glasses = Drawable & {
  /** Replaces the machines that have a picture: `paint` gives each its own. */
  upload: (machines: readonly Glazed[]) => void;
  /** Puts `picture` on the glass of machine `id`, one of those uploaded. */
  paint: (id: string, picture: Glass) => void;
  /** Has `machine`, one of those uploaded, `on` so far, 0 to 1: dark at 0, and brightening `plainly` where nothing may jump or flash. */
  turn: (machine: WithId & WithWaking, on: number, plainly: boolean) => void;
  /** Puts `name` on its marquee and its bands. */
  title: (id: string, name: Glass) => void;
  /** Whether pictures can be put up yet: not before the glasses' shader is compiled. */
  isReady: () => boolean;
  /** Whether machine `id` has had its marquee painted since it was first uploaded. */
  isTitled: (id: string) => boolean;
};

/** One machine on the GPU: its two textures and its light, with what binds them. */
type Held = Grouped & {
  picture: GPUTexture;
  marquee: GPUTexture;
  light: GPUBuffer;
  printed: GPUBindGroup;
  /** How far on it is, 0 to 1. */
  on: number;
  isPainted: boolean;
  isTitled: boolean;
};

/** The bytes of `glass-stage.wgsl`'s `Shining`, and of what is before its `on`. */
const SHINING_BYTES = 48;
const BEFORE_ON = 12;

/** How large a marquee is, in dots, as every machine is asked for one. */
export const MARQUEE = { wide: 320, tall: 80 } as const;

const textureOf = (
  device: GPUDevice,
  { wide, tall }: Record<'wide' | 'tall', number>,
): GPUTexture =>
  device.createTexture({
    size: [wide, tall],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });

/**
 * Live glasses on `device`, none and nothing compiled until the first
 * machines are uploaded: a floor without any costs nothing. `onError` hears a
 * shader that does not compile.
 */
export function createGlasses(
  device: GPUDevice,
  { layouts, of: programOf }: Programs,
  sampler: GPUSampler,
  onError: (error: Error) => void,
): Glasses {
  let program: GlassProgram | null = null;
  let isCompiling = false;
  let wanted: readonly Glazed[] = [];
  const held = new Map<string, Held>();
  let shown: Array<WithId & Record<keyof Glazing, Drawn | null>> = [];

  const heldFor = (id: string, { bindings: layout }: GlassProgram): Held => {
    const known = held.get(id);
    if (known !== undefined) return known;
    const picture = textureOf(device, GLASS);
    const marquee = textureOf(device, MARQUEE);
    const light = device.createBuffer({
      size: SHINING_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const made: Held = {
      picture,
      marquee,
      light,
      group: device.createBindGroup({
        layout,
        entries: [
          { binding: 0, resource: picture.createView() },
          { binding: 1, resource: marquee.createView() },
          { binding: 2, resource: sampler },
          { binding: 3, resource: { buffer: light } },
        ],
      }),
      printed: device.createBindGroup({
        layout: layouts.board,
        entries: [
          { binding: 0, resource: marquee.createView() },
          { binding: 1, resource: sampler },
        ],
      }),
      on: 0,
      isPainted: false,
      isTitled: false,
    };
    held.set(id, made);
    return made;
  };

  const write = (texture: GPUTexture, { pixels, wide, tall }: Glass): void => {
    device.queue.writeTexture({ texture }, pixels, { bytesPerRow: wide * 4 }, [
      wide,
      tall,
    ]);
  };

  const letGo = (): void => {
    for (const machine of shown) {
      for (const part of [machine.lit, machine.thrown, machine.bands]) {
        part?.buffer.destroy();
      }
    }
    shown = [];
  };

  /** Has what is wanted drawn, once there is a program to draw it. */
  const place = (): void => {
    if (program === null) return;
    const { glass, thrown: throwing } = program;
    letGo();
    shown = wanted.map(({ id, lit, thrown, bands }) => ({
      id,
      lit: drawnOf(device, lit, () => glass),
      thrown: drawnOf(device, thrown, () => throwing),
      bands: drawnOf(device, bands, (n) => programOf(n).boards),
    }));
  };

  const compile = async (): Promise<void> => {
    program = await compileGlass(device, layouts.uniform);
    place();
  };

  const forget = (id: string, { picture, marquee, light }: Held): void => {
    picture.destroy();
    marquee.destroy();
    light.destroy();
    held.delete(id);
  };

  return {
    upload: (machines) => {
      wanted = machines;
      const kept = new Set(machines.map(({ id }) => id));
      for (const [id, machine] of held) {
        if (!kept.has(id)) forget(id, machine);
      }
      place();
      if (machines.length === 0 || isCompiling) return;
      isCompiling = true;
      compile().catch((error: unknown) => {
        onError(asError(error));
      });
    },
    paint: (id, picture) => {
      if (program === null) return;
      const machine = heldFor(id, program);
      write(machine.picture, picture);
      device.queue.writeBuffer(
        machine.light,
        0,
        Float32Array.from(meanLight(picture)),
      );
      machine.isPainted = true;
    },
    turn: ({ id, waking }, on, plainly) => {
      if (program === null) return;
      const machine = heldFor(id, program);
      if (machine.on === on) return;
      const { dotSize, lineTilt, dawdle, struckAt, warmth, isUpright } =
        waking();
      device.queue.writeBuffer(
        machine.light,
        BEFORE_ON,
        Float32Array.of(
          on,
          Number(plainly),
          dotSize,
          lineTilt,
          dawdle,
          ...struckAt,
          warmth,
          Number(isUpright),
        ),
      );
      machine.on = on;
    },
    title: (id, name) => {
      if (program === null) return;
      const machine = heldFor(id, program);
      write(machine.marquee, name);
      machine.isTitled = true;
    },
    isReady: () => program !== null,
    isTitled: (id) => held.get(id)?.isTitled ?? false,
    draw: (pass, group) => {
      pass.setBindGroup(0, group);
      const known = shown.flatMap(({ id, ...parts }) => {
        const machine = held.get(id);
        if (machine === undefined) return [];
        return [
          { machine, isLit: machine.isPainted && machine.on > 0, ...parts },
        ];
      });
      for (const { machine, isLit, lit, bands } of known) {
        if (lit !== null && isLit) {
          pass.setBindGroup(1, machine.group);
          drawRuns(pass, lit);
        }
        if (bands !== null && machine.isTitled) {
          pass.setBindGroup(1, machine.printed);
          drawRuns(pass, bands);
        }
      }
      for (const { machine, isLit, thrown } of known) {
        if (thrown === null || !isLit) continue;
        pass.setBindGroup(1, machine.group);
        drawRuns(pass, thrown);
      }
    },
    dispose: () => {
      letGo();
      for (const [id, machine] of held) forget(id, machine);
    },
  };
}
