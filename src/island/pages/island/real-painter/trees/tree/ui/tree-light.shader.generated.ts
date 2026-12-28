// Generated from tree-light.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIGHT } from '@/nature/shared/air';

import { AIR_LIT, FRAME_BLOCK, SHADE } from '@/island/shared/frame';

import { TREE_CONSTANTS } from './tree-constants';

export const TREE_LIGHT = wgsl(
  'island/pages/island/real-painter/trees/tree/ui/tree-light',
  /* wgsl */ `
/// A matte surface returns its albedo over this of what lands on it.
const TREE_PI = 3.141592653589793;

/// What a lamp toward \`lamp\` lays on foliage facing \`normal\` that \`open\` of
/// the sky reaches: light wraps round a crown, since leaves face every way,
/// and the side turned from the lamp stands in the crown's own shade, the
/// deeper the less sky reaches it.
fn onFoliage(normal: vec3f, lamp: vec3f, open: f32) -> f32 {
  let facing = dot(normal, lamp);
  let wrapped = pow(clamp(facing * 0.5 + 0.5, 0.0, 1.0), 2.0);
  return wrapped * mix(open * open, 1.0, smoothstep(-0.3, 0.7, facing));
}

/// The radiance the eye has of a tree's surface: \`albedo\` of \`material\`
/// facing \`normal\` at \`about\` metres from the eye, \`open\` being the share of
/// the sky that reaches it — least in the heart of the crown and at the
/// trunk's foot. Leaves pass on some of the sun behind them, so a crown's rim
/// glows against the light.
fn treeLit(
  albedo: vec3f,
  material: f32,
  normal: vec3f,
  open: f32,
  about: vec3f,
) -> vec3f {
  let zenith = frame.zenith.xyz;
  let level = max(frame.zenith.w + dot(about, zenith), 0.0);
  let lift = dot(zenith, air.sun);
  let sunlight = airSunlight(level, lift) * sunThrough(about, level);
  let moonlight = moonlightAt(lift);
  // A face leaning from level sees less of the sky and more of the ground.
  let fill =
    (airSkylight(level, lift) + nightSkylightAt(lift))
      * mix(0.35, 1.0, 0.5 + 0.5 * dot(normal, zenith))
      * open;
  if (material == TREE_BARK) {
    let sun = sunlight * max(dot(normal, air.sun), 0.0);
    let moon = moonlight * max(dot(normal, frame.moon.xyz), 0.0);
    let bark = albedo / TREE_PI * ((sun + moon) * open + fill);
    return throughAir(nightPaled(bark), about);
  }
  let sun = sunlight * onFoliage(normal, air.sun, open);
  let moon = moonlight * onFoliage(normal, frame.moon.xyz, open);
  // Through the leaves: the sun behind the crown, seen from its shaded side.
  let against = max(dot(normalize(about), air.sun), 0.0);
  let through =
    sunlight * pow(against, 3.0) * open * 0.55 * vec3f(1.0, 1.0, 0.35);
  let leaves = albedo / TREE_PI * (sun + moon + through + fill);
  return throughAir(nightPaled(leaves), about);
}
`,
  AIR_LIGHT,
  AIR_LIT,
  FRAME_BLOCK,
  SHADE,
  TREE_CONSTANTS,
);
