// Generated from sea-lace.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { HASH } from '@/gpu/shared/shader/hash.shader.generated';
import { wgsl } from '@/gpu/shared/shader/wgsl';

export const SEA_LACE = wgsl(
  'nature/shared/seaface/sea-lace',
  /* wgsl */ `
/// What foam returns of the light on it.
const FOAM = 0.8;

/// How thick the wind's whitecaps lie where the surface is squeezed sideways
/// by \`squeeze\`: none on a round wave, churning at a crest squeezed to a point.
fn whitecaps(squeeze: f32) -> f32 {
  return smoothstep(0.6, 1.1, -squeeze);
}

/// How much of a pixel foam of thickness \`dense\` covers at \`p\` on the
/// lace's own plan: whole at 1 and over, then breaking into patches joined
/// by the threads that bubbles gather into along the walls between cells. A
/// pixel \`blur\` of that plan wide shows the threads and patches narrower
/// than itself as their mean, not as dots.
fn laceAt(p: vec2f, dense: f32, blur: f32) -> f32 {
  let warp =
    vec2f(fbm(p * 0.9, 11u, 3), fbm(p * 0.9 + vec2f(7.7, 3.1), 14u, 3)) - 0.5;
  let fold =
    vec2f(
      valueNoise(p * 3.7, 12u),
      valueNoise(p * 3.7 + vec2f(2.3, 9.1), 13u),
    ) - 0.5;
  let at = p + 0.9 * warp + 0.22 * fold;
  let patches =
    mix(0.5, fbm(at * 0.7, 17u, 4), 1.0 - smoothstep(0.7, 2.8, blur));
  let wide = 0.2 + 2.6 * blur;
  let wider = 0.4 + 9.0 * blur;
  // A thread drawn wider is drawn fainter, toward what the walls cover of
  // the sea on the whole, so the foam a far pixel shows is the near one's.
  // No wall runs whole round its cell: a thread swells, thins and breaks
  // off along its length, and its edge is frayed.
  let run = fbm(at * 1.9, 19u, 3);
  let strand = wide * mix(0.3, 1.15, run);
  let threads =
    smoothstep(0.36, 0.6, run) * mix(
      0.14,
      1.0 - smoothstep(0.0, strand, cellWalls(at * 2.6, 21u)),
      0.2 / wide,
    );
  let frayed =
    (fbm(p * 13.0, 24u, 2) - 0.5) * clamp(1.0 - 13.0 * blur, 0.0, 1.0);
  let fine =
    mix(
      0.29,
      1.0 - smoothstep(0.0, wider, cellWalls(at * 9.0, 22u)),
      0.4 / wider,
    );
  let body = 0.5 * patches + 0.36 * threads + 0.18 * fine + 0.07 * frayed;
  let open = 1.0 - 1.15 * min(dense, 1.0);
  let soft = 0.5 * min(blur, 1.0);
  return
    smoothstep(open - soft, open + 0.3 + soft, body) * smoothstep(
      0.02,
      0.1,
      dense,
    );
}

/// \`white\`, the light foam returns, as foam \`thick\` deep shows it at \`p\` on
/// the sea's plan: thin foam is a film the water shows through, churning
/// foam is white, and no two patches are quite as bright.
fn frothed(white: vec3f, p: vec2f, thick: f32) -> vec3f {
  let froth = 0.78 + 0.3 * fbm(p * 6.0, 41u, 3);
  return white * froth * mix(0.8, 1.0, min(thick, 1.0));
}
`,
  HASH,
);
