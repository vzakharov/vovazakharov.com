/// <reference types="@webgpu/types" />

import type { CanDispose } from '@/kernel/shared/typings';

import { DEPTH_FORMAT, SCENE_FORMAT } from '@/gpu/shared/frame';
import { compiled } from '@/gpu/shared/shader';

import { dressesOn, type Worn } from '@/cube/entities/world';

import { outsideLensSource } from '../../../lens';
import { VERTEX_LAYOUT } from '../../../mesh';
import { MIRROR_FORMATS } from '../../reflection';

/**
 * The pipelines of a floor's dress: its rooms' faces and the boards hung in
 * them, drawn as scene light and the mirrors it leaves; whoever walks among
 * them and the badges on those, drawn as what a mirror may hide; and the lens
 * that makes the frame of that.
 */
type Program = Lensed & {
  faces: GPURenderPipeline;
  walkers: GPURenderPipeline;
  badges: GPURenderPipeline;
  boards: GPURenderPipeline;
};

/** What a frame is seen through: the lens pass's pipeline. */
export type Lensed = { lens: GPURenderPipeline };

/** The bind group layouts every floor's pipelines share. */
type Layouts = {
  /** Group 0 of every pipeline: the frame's uniforms. */
  uniform: GPUBindGroupLayout;
  /** Group 1 of a board's: its texture and sampler. */
  board: GPUBindGroupLayout;
  /** Group 1 of a lens's: the scene, its glow and a sampler. */
  lens: GPUBindGroupLayout;
};

/** What is made ready before it first draws. */
export type Prepared = CanDispose & {
  /**
   * Resolves once it is, the same promise on every call; rejects with the
   * compiler's words on a shader that does not compile.
   */
  prepare: () => Promise<void>;
};

/** Compiles floors' shaders ahead of their being drawn. */
export type Preparing = {
  /**
   * Resolves once the shaders of `floors` are compiled, one for each dress of
   * theirs, in the air of floor `air`, the floor's own where none is given; a
   * floor's faces are uploaded only after that. Rejects with the compiler's
   * words on a shader that does not compile.
   */
  prepare: (floors: readonly number[], air?: number) => Promise<void>;
};

export type Programs = Preparing & {
  layouts: Layouts;
  /**
   * The lens of an eye outdoors, compiled the first time it is asked for;
   * rejects with the compiler's words where it does not compile.
   */
  outsideLens: () => Promise<GPURenderPipeline>;
  /**
   * The program of a floor's rooms of one dress in the air of floor `air`, the
   * floor's own where none is given; throws where the floor was not prepared
   * so.
   */
  of: (worn: Worn, air?: number) => Program;
};

/** What the scene pass writes: scene light, then what a mirror keeps. */
export const SCENE_TARGETS: GPUColorTargetState[] = [
  SCENE_FORMAT,
  ...MIRROR_FORMATS,
].map((format) => ({ format }));

/** What a walker writes of them: the mirror alone. */
const WALKER_TARGETS = SCENE_TARGETS.map((target, i) =>
  i === 1 ? target : { ...target, writeMask: 0 },
);

/** The WGSL of a room dressed as floor `dress` in the air of floor `air`. */
export type SourceOf = (dress: number, air: number) => string;

const keyOf = (dress: number, air: number): string =>
  `${String(dress)}/${String(air)}`;

/**
 * Each dress's program on `device`, `sourceOf` its WGSL, compiled the first
 * time a floor of it is prepared; a lens draws into a target of `format`.
 */
export function createPrograms(
  device: GPUDevice,
  format: GPUTextureFormat,
  sourceOf: SourceOf,
): Programs {
  const layouts: Layouts = {
    uniform: device.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: {},
        },
      ],
    }),
    board: device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ],
    }),
    lens: device.createBindGroupLayout({
      entries: [
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ],
    }),
  };
  const lensLayout = device.createPipelineLayout({
    bindGroupLayouts: [layouts.uniform, layouts.lens],
  });
  const facesLayout = device.createPipelineLayout({
    bindGroupLayouts: [layouts.uniform],
  });
  const boardsLayout = device.createPipelineLayout({
    bindGroupLayouts: [layouts.uniform, layouts.board],
  });

  /** The lens pipeline of `shader`, a module built on the lens stage. */
  const lensOf = async (shader: GPUShaderModule): Promise<GPURenderPipeline> =>
    device.createRenderPipelineAsync({
      layout: lensLayout,
      vertex: { module: shader, entryPoint: 'coverVertex' },
      fragment: {
        module: shader,
        entryPoint: 'lensFragment',
        targets: [{ format }],
      },
    });

  const compileOutsideLens = async (): Promise<GPURenderPipeline> => {
    return lensOf(
      await compiled(device, "The outside lens's shader", outsideLensSource()),
    );
  };
  let outsideLens: Promise<GPURenderPipeline> | null = null;

  const compiling = new Map<string, Promise<Program>>();
  const ready = new Map<string, Program>();

  const compile = async (dress: number, air: number): Promise<Program> => {
    const shader = await compiled(
      device,
      air === dress
        ? `Floor ${String(dress)}'s shader`
        : `Floor ${String(dress)}'s shader in floor ${String(air)}'s air`,
      sourceOf(dress, air),
    );
    const pipeline = async (
      layout: GPUPipelineLayout,
      fragment: string,
      targets = SCENE_TARGETS,
    ): Promise<GPURenderPipeline> =>
      device.createRenderPipelineAsync({
        layout,
        vertex: {
          module: shader,
          entryPoint: 'vertexMain',
          buffers: [VERTEX_LAYOUT],
        },
        fragment: {
          module: shader,
          entryPoint: fragment,
          targets,
        },
        primitive: { topology: 'triangle-list', cullMode: 'back' },
        depthStencil: {
          format: DEPTH_FORMAT,
          depthWriteEnabled: true,
          depthCompare: 'greater',
        },
      });
    const [faces, walkers, badges, boards, lens] = await Promise.all([
      pipeline(facesLayout, 'fragmentMain'),
      pipeline(facesLayout, 'walkerFragment', WALKER_TARGETS),
      pipeline(boardsLayout, 'badgeFragment', WALKER_TARGETS),
      pipeline(boardsLayout, 'boardFragment'),
      lensOf(shader),
    ]);
    const program = { faces, walkers, badges, boards, lens };
    ready.set(keyOf(dress, air), program);
    return program;
  };

  return {
    layouts,
    outsideLens: async () => {
      outsideLens ??= compileOutsideLens();
      return outsideLens;
    },
    prepare: async (floors, air) => {
      await Promise.all(
        floors.flatMap((n) =>
          dressesOn(n).map(async (dress) => {
            const key = keyOf(dress, air ?? n);
            const underWay = compiling.get(key) ?? compile(dress, air ?? n);
            compiling.set(key, underWay);
            return underWay;
          }),
        ),
      );
    },
    of: ({ n, dress }, air = n) => {
      const program = ready.get(keyOf(dress, air));
      if (program === undefined) {
        throw new Error(
          `Floor ${String(n)}'s rooms dressed as floor ${String(dress)}'s are drawn in floor ${String(air)}'s air before it was prepared`,
        );
      }
      return program;
    },
  };
}
