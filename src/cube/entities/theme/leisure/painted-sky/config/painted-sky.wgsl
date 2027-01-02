import package::cube::entities::theme::kit::lib::core::{WALL, FLOOR, OWNED, CEILING, TRIM, ROOM, Surf, Material, matte, polished, glowing, embossed, spaced, Lens};
import package::gpu::shared::shader::hash::{mix32, hashOf, unitOf, cellHash, valueNoise, fbm, worley};
import package::cube::entities::theme::kit::lib::stuff::stuff;
import package::cube::entities::theme::kit::lib::light::{Lamps, lampLevel, roomLight};
import package::cube::entities::theme::kit::lib::grade::{haze, tonemap, vignette};
import package::cube::entities::theme::leisure::shape::lib::shape::{inside, stroke, oneOf, behind};
import package::cube::entities::theme::kit::lib::scene::{sceneAt, glowAt};

fn lamps() -> Lamps {
  return
    Lamps(
      vec3f(2.7, 2.4, 1.8),
      vec3f(0.07, 0.075, 0.085),
      1,
      vec2f(0.8, 0.8),
      0.0,
    );
}

/// How far past its outline a board of scenery darkens what is behind it,
/// metres.
const SHADOW_REACH = 0.16;

/// `front`, a board of scenery cut out along `d`, the signed distance in
/// metres to its outline, stood before `back`: its bare edge shows pale, and
/// it throws a shadow on what is behind it.
fn cutOut(back: vec3f, front: vec3f, d: f32) -> vec3f {
  let shaded = back * (0.62 + 0.38 * smoothstep(0.0, SHADOW_REACH, d));
  let edged = mix(front, vec3f(0.6, 0.55, 0.45), 0.6 * stroke(d + 0.01, 0.02));
  return mix(shaded, edged, inside(d));
}

/// The signed distance, near enough, to the clouds of a board, `at` being
/// measured in clouds: the higher `clear`, the fewer there are.
fn toCloud(at: vec2f, salt: u32, clear: f32) -> f32 {
  return (clear - fbm(at, salt, 3)) * 1.6;
}

/// Lollipop trees in a row along a board whose ground is `ground` metres
/// high, some of them missing: the signed distance to the nearest one's crown
/// and to its trunk. It stops growing at SHADOW_REACH, so that two trees'
/// distances agree where one's stretch of the row meets the next.
fn toTrees(at: vec2f, ground: f32) -> vec2f {
  let word = cellHash(vec2i(i32(floor(at.x / 1.7)), 0), 293u);
  let size = mix(0.16, 0.34, unitOf(word));
  let x = spaced(at.x, 1.7) - 0.7 * (unitOf(mix32(word)) - 0.5);
  let up = at.y - ground - 0.5 - size;
  let tree = vec2f(length(vec2f(x, up)) - size, max(abs(x) - 0.035, up));
  let isMissing = unitOf(mix32(word ^ 0x5bu)) < 0.35;
  return min(select(tree, vec2f(SHADOW_REACH), isMissing), vec2f(SHADOW_REACH));
}

/// Where the paint has come off `at` a point `h` metres up, 1, and where it
/// holds, 0: specks at the foot of a wall, and patches anywhere, the middle of
/// the sky included.
fn bare(at: vec2f, h: f32, seed: u32) -> f32 {
  let grain = fbm(at * 6.0, seed ^ 0x93u, 3);
  let patches = fbm(at * 1.1, seed ^ 0x95u, 2) + 0.1 * grain;
  return max(step(0.86, patches), step(0.9, grain + 0.22 * exp(-h / 0.35)));
}

/// `paint` brushed on plaster, `brush` being its strokes, and gone where
/// `gone` is 1.
fn coated(s: Surf, paint: vec3f, brush: f32, gone: f32) -> vec3f {
  let trowel = fbm(s.uv * vec2f(3.0, 7.0), 304u, 3);
  let plaster = vec3f(0.2, 0.17, 0.15) * (0.55 + 0.9 * trowel);
  return mix(paint * (0.9 + 0.14 * brush), plaster, gone);
}

/// A painted landscape as deep as a real one: sky and cumulus, far hills,
/// near ones with trees, bushes in front, each a flat board standing its own
/// way behind the wall. The wall is a wall all the same: it takes the lamps'
/// light where it stands, and where its paint has come off there is plaster,
/// nearer than all of it. Two walls that meet do not agree about the hills.
fn mural(s: Surf) -> Material {
  let h = s.p.y;
  let back = behind(s, 7.0);
  let far = behind(s, 3.0);
  let near = behind(s, 1.0);
  let front = behind(s, 0.25);

  var colour =
    mix(
      vec3f(0.5, 0.62, 0.68),
      vec3f(0.08, 0.26, 0.6),
      smoothstep(1.3, 2.3, h),
    );
  let cloud =
    toCloud(back * vec2f(0.36, 0.75), 290u, 0.55) + 0.1 * abs(back.y - 2.6);
  let lit =
    mix(
      vec3f(0.42, 0.44, 0.56),
      vec3f(0.74, 0.73, 0.68),
      smoothstep(-0.05, 0.25, 0.3 * (back.y - 2.4) - cloud),
    );
  colour = cutOut(colour, lit, cloud);

  let ridge = 1.25 + 0.3 * sin(far.x * 0.5 + 2.0) + 0.14 * sin(far.x * 1.3);
  colour = cutOut(colour, vec3f(0.1, 0.27, 0.22), far.y - ridge);

  let brow = 0.66 + 0.16 * sin(near.x * 0.9) + 0.08 * sin(near.x * 2.1 + 1.0);
  let trees = toTrees(near, brow);
  colour = cutOut(colour, vec3f(0.2, 0.1, 0.04), trees.y);
  colour = cutOut(colour, vec3f(0.05, 0.24, 0.07), trees.x);
  let bloom = worley(near * 4.5, 291u);
  let petal =
    oneOf(
      bloom.y * 2.0 - 1.0,
      vec3f(0.6, 0.05, 0.04),
      vec3f(0.65, 0.5, 0.04),
      vec3f(0.7, 0.68, 0.62),
      vec3f(0.5, 0.1, 0.4),
    );
  let meadow =
    mix(
      vec3f(0.12, 0.36, 0.06),
      petal,
      inside(bloom.x / 4.5 - 0.03) * step(0.5, bloom.y),
    );
  colour = cutOut(colour, meadow, near.y - brow);

  let bush = 0.2 + 0.07 * sin(front.x * 0.8) + 0.13 * abs(sin(front.x * 3.3));
  colour = cutOut(colour, vec3f(0.03, 0.16, 0.05), front.y - bush);

  let brush = valueNoise(vec2f(s.uv.x * 14.0, h * 130.0), 292u);
  let gone = bare(s.uv, h, s.seed);
  let coat = coated(s, colour, brush, gone);
  return
    embossed(s, polished(coat, 0.14 * (1.0 - gone)), 0.5 * brush - gone, 0.002);
}

/// The ceilings whose sky slides the wrong way: one room in this many.
const WRONG_WAY_ONE_IN = 1u;

/// The point of a sky `depth` metres above the ceiling that the eye sees
/// through it, metres east and south. In a room where it slides the wrong way
/// nothing shows while the eye stands still, and a step forward moves the
/// clouds as a step back should.
fn above(s: Surf, depth: f32) -> vec2f {
  let world = vec2f(s.cell) * ROOM.xz + s.p.xz;
  let out = s.view.xz * s.far;
  let eye = world - out;
  let isWrong = hashOf(s.seed, 0x94u) % WRONG_WAY_ONE_IN == 0u;
  return
    select(eye, -eye, isWrong) + out + s.view.xz / max(s.view.y, 0.05) * depth;
}

/// More sky overhead, as deep as the walls', and nailed flat to the ceiling
/// before it a sun round every lamp, with its rays painted on.
fn sunned(s: Surf) -> Material {
  let p = s.p.xz - ROOM.xz * 0.5;
  let r = length(p);
  let disc = inside(r - 0.42);
  let wave = 0.06 * sin(atan2(p.y, p.x) * 3.0 + f32(s.seed & 7u));
  let ray =
    step(0.5, fract(atan2(p.y, p.x) * 14.0 / 6.2832))
      * inside(r - 0.98 - wave)
      * (1.0 - inside(r - 0.5));
  var sky = vec3f(0.07, 0.22, 0.55);
  sky =
    cutOut(
      sky,
      vec3f(0.5, 0.53, 0.62),
      toCloud(above(s, 2.0) * 0.3, 294u, 0.57),
    );
  sky =
    cutOut(
      sky,
      vec3f(0.72, 0.72, 0.69),
      toCloud(above(s, 0.8) * 0.45, 303u, 0.6),
    );
  sky = cutOut(sky, vec3f(0.5, 0.48, 0.4), r - 0.42);
  sky = mix(sky, vec3f(0.72, 0.52, 0.04), ray);
  let brush = valueNoise(s.uv * vec2f(120.0, 14.0), 295u);
  let gone = bare(s.uv, s.p.y, s.seed) * (1.0 - disc);
  let level = lampLevel(s, vec2i(0), 0.0);
  return
    embossed(
      s,
      glowing(
        coated(s, sky, brush, gone),
        lamps().colour * (2.2 * disc * level),
      ),
      0.5 * brush - gone,
      0.002,
    );
}

/// Poured rubber crumb: terracotta, with a blue river, green banks and
/// yellow stepping stones laid into it.
fn crumbed(s: Surf) -> Material {
  let crumb = worley(s.uv * 95.0, 296u);
  let lie = fbm(s.uv * 0.33, 297u, 3);
  let river = stroke(lie - 0.5, 0.07);
  let bank = smoothstep(0.64, 0.645, lie);
  let stone = worley(s.uv * 1.1, 298u);
  let step_ = inside(stone.x / 1.1 - 0.16) * step(0.55, stone.y);
  var colour = vec3f(0.3, 0.07, 0.04);
  colour = mix(colour, vec3f(0.05, 0.25, 0.07), bank);
  colour = mix(colour, vec3f(0.03, 0.13, 0.42), river);
  colour = mix(colour, vec3f(0.62, 0.45, 0.03), step_);
  let fleck = mix(0.7, 1.25, crumb.y) * (0.7 + 0.5 * crumb.x);
  return embossed(s, matte(colour * fleck), crumb.x, 0.002);
}

fn themeMaterial(s: Surf) -> Material {
  switch s.kind {
    case WALL: {
      return mural(s);
    }
    case FLOOR, OWNED: {
      return crumbed(s);
    }
    case CEILING: {
      return sunned(s);
    }
    case TRIM: {
      let stripe = step(0.5, fract((s.p.y + s.uv.x * 0.6) / 0.4));
      return
        polished(
          mix(vec3f(0.6, 0.45, 0.03), vec3f(0.5, 0.04, 0.03), stripe),
          0.55,
        );
    }
    default: {
      return stuff(s);
    }
  }
}

fn themeLight(s: Surf, m: Material) -> vec3f {
  return haze(roomLight(s, m, lamps()), s, AIR, 70.0);
}

/// How sharply the scene's depth breaks at `uv`: 0 across a flat face, 1
/// at an outline or a fold.
fn outline(uv: vec2f, by: vec2f) -> f32 {
  let here = 1.0 / max(sceneAt(uv).a, 0.05);
  let east = 1.0 / max(sceneAt(uv + vec2f(by.x, 0.0)).a, 0.05);
  let west = 1.0 / max(sceneAt(uv - vec2f(by.x, 0.0)).a, 0.05);
  let south = 1.0 / max(sceneAt(uv + vec2f(0.0, by.y)).a, 0.05);
  let north = 1.0 / max(sceneAt(uv - vec2f(0.0, by.y)).a, 0.05);
  let bend = abs(east + west - 2.0 * here) + abs(south + north - 2.0 * here);
  return smoothstep(0.012, 0.05, bend / here);
}

/// The frame as a picture book prints it: flat washes in a few steps of
/// light, an ink line round every thing, the paper showing through.
fn themeLens(l: Lens) -> vec3f {
  let seen = tonemap((sceneAt(l.uv).rgb + glowAt(l.uv) * 0.1) * 1.05);
  let light = max(dot(seen, vec3f(0.3, 0.59, 0.11)), 0.02);
  let stepped = (floor(light * 7.0) + 0.5) / 7.0;
  let wash = mix(seen, seen * (stepped / light), 0.7);
  let wobble =
    (vec2f(
      valueNoise(l.pixel * 0.03, 299u),
      valueNoise(l.pixel * 0.03, 300u),
    ) - 0.5) * 3.0;
  let ink = outline(l.uv + wobble / l.size, 1.6 / l.size);
  let tooth =
    0.93
      + 0.07 * valueNoise(l.pixel * 0.7, 301u)
      + 0.03 * valueNoise(l.pixel * 0.05, 302u);
  return
    mix(wash, vec3f(0.07, 0.05, 0.1), 0.88 * ink) * tooth * vignette(l, 0.18);
}
