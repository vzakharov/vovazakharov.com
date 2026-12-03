// Generated from air-lit.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_LIGHT } from '@/nature/shared/air/air-light.shader.generated';

import { FRAME_BLOCK } from './frame-block';
import { LAMPS } from './lamps.shader.generated';

export const AIR_LIT = wgsl(
  'island/shared/frame/air-lit',
  /* wgsl */ `
/// The frame's moon lamp, which is per unit of the screen's white, in the
/// air's units.
const MOON_IN_AIR = 9.0;

/// The radiance a matte surface of \`albedo\` facing \`normal\` returns, \`level\`
/// metres above the sea where up is \`zenith\`.
fn matteInAir(
  albedo: vec3f,
  normal: vec3f,
  zenith: vec3f,
  level: f32,
) -> vec3f {
  let height = max(level, 0.0);
  let lift = dot(zenith, air.sun);
  let sun = airSunlight(height, lift) * max(dot(normal, air.sun), 0.0);
  // A face leaning from level sees less of the sky and more of the ground.
  let sky =
    airSkylight(height, lift) * mix(0.35, 1.0, 0.5 + 0.5 * dot(normal, zenith));
  let moon =
    frame.moonLamp.rgb * max(dot(normal, frame.moon.xyz), 0.0) * MOON_IN_AIR;
  return albedo / PI * (sun + sky + moon);
}

/// \`colour\`, the radiance leaving a point \`about\` the eye in metres, as the
/// eye has it through the air between them.
fn throughAir(colour: vec3f, about: vec3f) -> vec3f {
  let metres = length(about);
  let reach = airReach(about / max(metres, 1e-6), metres);
  return colour * reach.kept + reach.glow;
}
`,
  AIR_LIGHT,
  FRAME_BLOCK,
  LAMPS,
);
