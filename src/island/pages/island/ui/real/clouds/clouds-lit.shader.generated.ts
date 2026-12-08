// Generated from clouds-lit.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIGHT } from '@/nature/shared/air';

import { AIR_LIT, FRAME_BLOCK, LAMPS } from '@/island/shared/frame';

export const CLOUDS_LIT = wgsl(
  'island/pages/island/ui/real/clouds/clouds-lit',
  /* wgsl */ `
/// The air between the eye and a cloud \`metres\` along \`dir\`. The sky behind
/// the cloud holds the night's dome as well as the air's sunlit glow, and from
/// dusk on the dome is most of the horizon's light: the air before the cloud
/// returns the share of it its own depth holds, so a far cloud fades into the
/// sky behind it rather than darkening and reddening against it.
fn cloudAir(dir: vec3f, metres: f32) -> AirReach {
  let reach = airReach(dir, metres);
  return AirReach(reach.glow + nightSky(dir) * (1.0 - reach.kept), reach.kept);
}

/// What lights a cloud by night where the sun stands at \`lift\` to up, spread
/// through it as the sky's light is: the night sky's fill and the moon, as
/// high as it stands over the eye, each as dim as the cloud's own day makes it.
fn cloudNight(lift: f32) -> vec3f {
  let moon = max(dot(frame.moon.xyz, frame.zenith.xyz), 0.0);
  return nightSkylightAt(lift) + moonlightAt(lift) * moon;
}

/// What the clouds along a ray amount to: the light they send the eye, what
/// they let through, and where the nearest of them is, metres.
struct Clouded {
  light: vec3f,
  through: f32,
  front: f32,
}

/// The light a cloud sends toward the eye per unit of its extinction, at a
/// point \`height\` over the sea, \`lift\` its sun's cosine to up there, with
/// \`depth\` the optical depth between it and the sun, \`first\` the phase of its
/// first scattering along the eye's ray, and \`shell\` its height within its
/// cloud's layer, 0 to 1.
fn deckLight(
  height: f32,
  lift: f32,
  depth: f32,
  first: f32,
  shell: f32,
) -> vec3f {
  let sun = airSunlight(height, lift);
  let sky = airSkylight(height, lift) + cloudNight(lift);
  // The first scattering keeps the droplets' forward peak, the silver lining;
  // the light scattered again and again inside the cloud has forgotten its
  // way and comes out evenly, and there is more of it than of the first, so
  // a sunlit flank seen side-on stands near the white of a matte face rather
  // than at half of it, where the sky's fill would set its hue. Into the
  // cloud, the beam falls off at its full depth until what the droplets
  // scatter on forward, falling off at a quarter of it, outlasts it: a
  // shallow shadow keeps its whole contrast, a deep one bottoms out softly.
  let unshadowed = first + 1.8 + 1.4;
  let orders = unshadowed * max(exp(-depth), 0.7 * exp(-0.25 * depth));
  // Its crown sees the whole sky, its flanks less of it toward the base, its
  // underside the sunlit ground.
  let below = sun * max(lift, 0.0) * 0.06 * (1.0 - shell);
  return sun * orders / (4.0 * PI) + (sky * (0.35 + 0.65 * shell) + below) / PI;
}

/// \`near\` laid over \`far\`.
fn over(near: Clouded, far: Clouded) -> Clouded {
  var front = near.front;
  if (front <= 0.0) {
    front = far.front;
  }
  return
    Clouded(
      near.light + near.through * far.light,
      near.through * far.through,
      front,
    );
}
`,
  AIR_LIT,
  FRAME_BLOCK,
  LAMPS,
  AIR_LIGHT,
);
