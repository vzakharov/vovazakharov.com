// The noise the clouds are carved from, baked once into a volume that tiles:
// r a smooth body, g billows folded into knobs with creases between, b a
// broader smooth swell, a finer billows. Gradient noise, folded rather than
// cellular, so no field of round pits shows. A mip level is baked with only
// the lattices it holds two texels of, which is what filtering would leave.

import package::gpu::shared::shader::hash::{hashOf, pointHash, unitOf};
import package::island::pages::island::real_painter::clouds::field::ui::clouds_numbers::{CLOUDS_SHAPE_SALT, CLOUDS_DETAIL_SALT};

struct CloudBake {
  /// Texels a side at this level, and the finest lattice it keeps.
  size: u32,
  finest: u32,
  /// 1 for the detail's volume, 0 for the shape's.
  detail: u32,
  pad: u32,
}

@group(0) @binding(0) var<uniform> cloudBake: CloudBake;
@group(0) @binding(1) var bakedNoise: texture_storage_3d<rgba8unorm, write>;

/// The lattice's slope at `cell`, which repeats every `lattice` cells.
fn latticeSlope(cell: vec3i, lattice: i32, salt: u32) -> vec3f {
  let wrapped = ((cell % lattice) + lattice) % lattice;
  let word = pointHash(wrapped, salt);
  return
    normalize(
      vec3f(
        unitOf(word),
        unitOf(hashOf(word, 1u)),
        unitOf(hashOf(word, 2u)),
      ) * 2.0
        - 1.0
        + vec3f(1e-4),
    );
}

/// Gradient noise about 0 at `p`, `lattice` cells to the volume's side.
fn gradientNoise(p: vec3f, lattice: i32, salt: u32) -> f32 {
  let cell = vec3i(floor(p));
  let f = fract(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var corners: array<f32, 8>;
  for (var i = 0; i < 8; i++) {
    let o = vec3i(i & 1, (i >> 1) & 1, (i >> 2) & 1);
    corners[i] = dot(latticeSlope(cell + o, lattice, salt), f - vec3f(o));
  }
  let x0 = mix(corners[0], corners[1], u.x);
  let x1 = mix(corners[2], corners[3], u.x);
  let x2 = mix(corners[4], corners[5], u.x);
  let x3 = mix(corners[6], corners[7], u.x);
  return mix(mix(x0, x1, u.y), mix(x2, x3, u.y), u.z);
}

/// Octaves from `first` cells a side, each twice the last, up to the level's
/// finest; `folded` takes each octave's size alone, which billows.
fn octaves(q: vec3f, first: u32, salt: u32, folded: bool) -> f32 {
  var sum = 0.0;
  var weight = 0.5;
  var lattice = first;
  for (var k = 0u; k < 6u; k++) {
    if (lattice > cloudBake.finest) {
      break;
    }
    let n = gradientNoise(q * f32(lattice), i32(lattice), salt + k * 101u);
    // Folded, a knob rises either side of each crease where the noise
    // crosses 0.
    sum += weight * select(n * 1.4, abs(n) * 2.8 - 0.7, folded);
    weight *= 0.5;
    lattice *= 2u;
  }
  return sum;
}

@compute @workgroup_size(4, 4, 4)
fn bakeCloudNoise(@builtin(global_invocation_id) id: vec3u) {
  let size = cloudBake.size;
  if (any(id >= vec3u(size))) {
    return;
  }
  let q = (vec3f(id) + 0.5) / f32(size);
  let salt =
    select(CLOUDS_SHAPE_SALT, CLOUDS_DETAIL_SALT, cloudBake.detail == 1u);
  let noise =
    vec4f(
      0.5 + 0.5 * octaves(q, 4u, salt, false),
      0.5 + 0.5 * octaves(q, 8u, salt + 1000u, true),
      0.5 + 0.5 * octaves(q, 2u, salt + 2000u, false),
      0.5 + 0.5 * octaves(q, 16u, salt + 3000u, true),
    );
  textureStore(bakedNoise, id, clamp(noise, vec4f(0.0), vec4f(1.0)));
}
