// Generated from sea-lamps.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIGHT } from '@/nature/shared/air';

import { AIR_LIT, LAMPS } from '@/island/shared/frame';

export const SEA_LAMPS = wgsl(
  'island/pages/island/real-painter/water/ui/sea-lamps',
  /* wgsl */ `
/// What a white matte face square to the sun shows at the sea's level, where
/// the sun stands at \`lift\` to up.
fn seaSunLight(lift: f32) -> vec3f {
  return airSunlight(0.0, lift) / PI;
}

/// What a white matte face square to the moon shows, where the sun stands
/// at \`lift\` to up.
fn seaMoonLight(lift: f32) -> vec3f {
  return moonlightAt(lift) / PI;
}

/// What a white matte face under the open sky shows of the sky alone, at the
/// sea's level where the sun stands at \`lift\` to up.
fn seaSkyFill(lift: f32) -> vec3f {
  return (airSkylight(0.0, lift) + nightSkylightAt(lift)) / PI;
}

/// The sky's radiance along \`way\` as water mirrors it, \`fill\` being the
/// sky's fill there. The air's sky table is the sky about the eye, which is
/// the sky over the water while the eye is low; an eye well up the air sees
/// water far off under another sky, known there only by its fill.
fn seaSky(way: vec3f, fill: vec3f) -> vec3f {
  return
    mix(airSky(way) + nightSky(way), fill, smoothstep(2e3, 2e4, air.height));
}
`,
  AIR_LIT,
  LAMPS,
  AIR_LIGHT,
);
