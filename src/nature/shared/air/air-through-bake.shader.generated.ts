// Generated from air-through-bake.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_MEDIUM } from './air-medium';
import { AIR_SHELL } from './air-shell.shader.generated';
import { AIR_THROUGH } from './air-through.shader.generated';

export const AIR_THROUGH_BAKE = wgsl(
  'nature/shared/air/air-through-bake',
  /* wgsl */ `
@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var throughOut: texture_storage_2d<rgba16float, write>;

const THROUGH_STEPS = 40;

@compute @workgroup_size(8, 8)
fn bakeThrough(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(throughOut);
  let ray = throughRay(air.ground, vec2f(id.xy) / vec2f(size - 1u));
  let step =
    shellCrossings(air.ground, ray.x, ray.y, AIR_TOP).y / f32(THROUGH_STEPS);
  var depth = vec3f(0.0);
  for (var i = 0; i < THROUGH_STEPS; i++) {
    let far = (f32(i) + 0.5) * step;
    depth += airMix(heightAlong(air.ground, ray.x, ray.y, far)).fade * step;
  }
  textureStore(throughOut, id.xy, vec4f(exp(-depth), 1.0));
}
`,
  AIR_MEDIUM,
  AIR_SHELL,
  AIR_THROUGH,
);
