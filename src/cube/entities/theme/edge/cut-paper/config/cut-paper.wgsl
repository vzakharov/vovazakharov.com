import package::cube::entities::theme::kit::lib::core::{WALL, FLOOR, OWNED, CEILING, TRIM, Surf, Material, matte, Lens, wallOf};
import package::gpu::shared::shader::hash::hashOf;
import package::cube::entities::theme::edge::pattern::lib::pattern::fromMiddle;
import package::cube::entities::theme::edge::screen::lib::screen::{shown, creaseAt};
import package::cube::entities::theme::kit::lib::stuff::stuff;
import package::cube::entities::theme::kit::lib::grade::{grain, vignette};
import package::cube::entities::theme::kit::lib::scene::sceneAt;

const PAPERS =
  array<vec3f, 6>(
    vec3f(0.85, 0.73, 0.49),
    vec3f(0.71, 0.055, 0.022),
    vec3f(0.81, 0.39, 0.018),
    vec3f(0.006, 0.15, 0.17),
    vec3f(0.008, 0.013, 0.064),
    vec3f(0.85, 0.32, 0.34),
  );

/// How far on from a room's first paper each of its faces' is, in two rooms.
const SPREADS =
  array<array<u32, 5>, 2>(
    array<u32, 5>(0u, 2u, 3u, 5u, 1u),
    array<u32, 5>(0u, 1u, 3u, 4u, 2u),
  );

/// The room's paper for its face number `face`, 0 to 4: five different papers
/// of the six, so no two faces of a room run together.
fn paperOf(s: Surf, face: u32) -> vec3f {
  let roll = hashOf(s.seed, 0x57u);
  return PAPERS[(roll + SPREADS[(roll >> 6u) & 1u][face]) % 6u];
}

fn themeMaterial(s: Surf) -> Material {
  switch s.kind {
    case WALL: {
      // The two walls that face each other across a room share a paper, and
      // so do all the slanted ones.
      let wall = wallOf(s);
      return matte(paperOf(s, select(3u - (wall & 1u), 4u, wall >= 4u)));
    }
    case FLOOR, OWNED: {
      return matte(paperOf(s, 0u));
    }
    case CEILING: {
      let disc = 1.0 - smoothstep(0.78, 0.8, fromMiddle(s));
      return matte(mix(paperOf(s, 1u), vec3f(0.97, 0.93, 0.8), disc));
    }
    case TRIM: {
      return matte(vec3f(0.012));
    }
    default: {
      return stuff(s);
    }
  }
}

fn themeLight(s: Surf, m: Material) -> vec3f {
  return m.albedo + m.emission;
}

fn themeLens(l: Lens) -> vec3f {
  let ink = max(creaseAt(l, 1.0), creaseAt(l, 2.2));
  let page = mix(sceneAt(l.uv).rgb, vec3f(0.006, 0.006, 0.012), ink);
  return shown(page) * vignette(l, 0.12) + grain(l) * 0.012;
}
