// Generated from tree-light.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK, LAMPS } from '@/island/shared/frame';

import { TREE_CONSTANTS } from './tree-constants';

export const TREE_LIGHT = wgsl(
  'island/pages/island/ui/real/trees/tree-light',
  /* wgsl */ `
/// What a lamp toward \`lamp\` lays on foliage facing \`normal\` that \`open\` of
/// the sky reaches: light wraps round a crown, since leaves face every way,
/// and the side turned from the lamp stands in the crown's own shade, the
/// deeper the less sky reaches it.
fn onFoliage(normal: vec3f, lamp: vec3f, open: f32) -> f32 {
  let facing = dot(normal, lamp);
  let wrapped = pow(clamp(facing * 0.5 + 0.5, 0.0, 1.0), 2.0);
  return wrapped * mix(open * open, 1.0, smoothstep(-0.3, 0.7, facing));
}

/// The radiance of a tree's surface: \`albedo\` of \`material\` facing \`normal\`
/// at \`about\` metres from the eye, \`open\` being the share of the sky that
/// reaches it — least in the heart of the crown and at the trunk's foot.
/// Leaves pass on some of the sun behind them, so a crown's rim glows against
/// the light.
fn treeLit(
  albedo: vec3f,
  material: f32,
  normal: vec3f,
  open: f32,
  about: vec3f,
) -> vec3f {
  let fill =
    mix(
      frame.groundLamp.rgb,
      frame.skyLamp.rgb,
      0.5 + 0.5 * dot(normal, frame.zenith.xyz),
    ) * open;
  if (material == TREE_BARK) {
    let sun = frame.sunLamp.rgb * max(dot(normal, frame.sun.xyz), 0.0);
    let moon = frame.moonLamp.rgb * max(dot(normal, frame.moon.xyz), 0.0);
    return albedo / PI * ((sun + moon) * TREE_IRRADIANCE * open + fill);
  }
  let sun = frame.sunLamp.rgb * onFoliage(normal, frame.sun.xyz, open);
  let moon = frame.moonLamp.rgb * onFoliage(normal, frame.moon.xyz, open);
  // Through the leaves: the sun behind the crown, seen from its shaded side.
  let against = max(dot(normalize(about), frame.sun.xyz), 0.0);
  let through =
    frame.sunLamp.rgb * pow(against, 3.0) * open * 0.55 * vec3f(1.0, 1.0, 0.35);
  return albedo / PI * ((sun + moon + through) * TREE_IRRADIANCE + fill);
}
`,
  FRAME_BLOCK,
  LAMPS,
  TREE_CONSTANTS,
);
