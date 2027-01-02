import { HASH, wgsl } from '@/gpu/shared/shader';

import { STANDING_WATER } from '../model/puddle';

const { perMetre, salt, octaves, from, to } = STANDING_WATER;

/** Where water stands on a track's bed, by the numbers `isPuddle` goes by. */
export const PUDDLES = wgsl(
  'puddles',
  /* wgsl */ `
/// How much of the bed at \`uv\`, in metres, is under water, 0 to 1.
fn waterOn(uv: vec2f) -> f32 {
  let deep = fbm(uv * ${String(perMetre)}, ${String(salt)}u, ${String(octaves)});
  return smoothstep(${String(from)}, ${String(to)}, deep);
}
`,
  HASH,
);
