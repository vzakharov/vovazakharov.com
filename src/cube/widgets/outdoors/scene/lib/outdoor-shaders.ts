import type { Wgsl } from '@/gpu/shared/shader';

import { AERIAL, DAYLIGHT } from '@/nature/shared/air';
import { OUTDOOR_STAGE } from '@/nature/shared/outdoors';
import { SEA } from '@/nature/shared/seaface';
import { SKY, SKY_CLOUD_SHADER } from '@/nature/shared/sky';
import {
  GROUND_SHAPE,
  GROUND_WETNESS,
  SHORE_WATER,
  SUN_SHADOW,
  supplies,
  worldSource,
} from '@/nature/shared/world';

import {
  ISLAND_HEIGHT,
  SHORE_CUSPS,
  SHORE_WETNESS,
  WATER_LEVEL,
} from '@/cube/entities/island';

import { CUBE_SHADOW } from '../../stage';
import { SAND_SHADER, SHELL_SHADER, SKY_SHADER } from '../../surface';

/**
 * Every outdoor shader by name, as the roots it is assembled from: a layer
 * compiles its own from here, and `pnpm check:shaders` compiles them all.
 * `seam` is no layer's: the pieces every layer may call, compiled together.
 */
export const OUTDOOR_SHADERS = {
  seam: [
    OUTDOOR_STAGE,
    SKY,
    AERIAL,
    DAYLIGHT,
    ISLAND_HEIGHT,
    WATER_LEVEL,
    CUBE_SHADOW,
  ],
  sky: [SKY_SHADER],
  skyClouds: [SKY_CLOUD_SHADER],
  sand: [SAND_SHADER],
  shell: [SHELL_SHADER],
  sea: [SEA],
} as const satisfies Record<string, readonly Wgsl[]>;

/** The line every outdoor shader opens with: its materials branch freely. */
const HEAD = 'diagnostic(off, derivative_uniformity);';

/** What nature's outdoors leaves to its world, as the cube's island has it. */
const CUBE_WORLD = [
  supplies(
    GROUND_SHAPE,
    /* wgsl */ `
fn groundHeight(xz: vec2f) -> f32 {
  return islandHeight(xz);
}

fn groundRise(xz: vec2f) -> vec2f {
  return shoreRise(xz);
}
`,
    ISLAND_HEIGHT,
    WATER_LEVEL,
  ),
  supplies(
    GROUND_WETNESS,
    /* wgsl */ `
fn groundWetness(xz: vec2f, t: f32) -> vec2f {
  return shoreWetness(xz, t);
}
`,
    SHORE_WETNESS,
  ),
  supplies(
    SHORE_WATER,
    /* wgsl */ `
fn seaLevel(xz: vec2f, t: f32) -> f32 {
  return waterLevel(xz, t);
}

fn shoreCusp(xz: vec2f) -> f32 {
  return cuspAt(xz);
}
`,
    WATER_LEVEL,
    SHORE_CUSPS,
  ),
  supplies(
    SUN_SHADOW,
    /* wgsl */ `
fn sunShadow(p: vec3f) -> f32 {
  return cubeShadow(p);
}
`,
    CUBE_SHADOW,
  ),
];

/** `roots` and what they need, as one outdoor shader's whole source. */
export const outdoorSource = (roots: readonly Wgsl[]): string =>
  `${HEAD}\n${worldSource(roots, CUBE_WORLD)}`;
