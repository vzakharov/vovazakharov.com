// Generated from land-layer.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIGHT } from '@/nature/shared/air';
import { WATER_LIGHT } from '@/nature/shared/water';

import { AIR_LIT, FRAME_BLOCK } from '@/island/shared/frame';

import { LAND_BANDS } from './land-bands.shader.generated';
import { LAND_BELT } from './land-belt.shader.generated';
import { LAND_CONSTANTS } from './land-constants';
import { LAND_GROUND } from './land-ground.shader.generated';
import { LAND_NOISE } from './land-noise.shader.generated';
import { UNDERWATER } from './underwater.shader.generated';

export const LAND_LAYER = wgsl(
  'island/pages/island/real-painter/land/ui/land-layer',
  /* wgsl */ `
/// How far a mesh's lean is drawn out from afar, so relief a pixel averages
/// over still reads by its light: none within \`FAR_FROM\`, all of it past
/// \`FAR_TO\`, metres.
const FAR_RELIEF = 3.0;
const FAR_FROM = 40000.0;
const FAR_TO = 1500000.0;

struct LandVertex {
  /// Metres about the tile's centre.
  @location(0) position: vec3f,
  /// The height the vertex is coloured by, metres above the sea.
  @location(1) level: f32,
  @location(2) normal: vec4f,
  /// The shares of forest cover, sand and bare shore rock under the vertex.
  @location(3) cover: vec4f,
  /// The piece's own: its centre in metres about the eye, and in w what its
  /// clip depth is scaled by, under one for a stand-in drawn behind.
  @location(4) piece: vec4f,
}

struct LandVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  @location(1) level: f32,
  @location(2) normal: vec3f,
  @location(3) cover: vec3f,
}

@vertex
fn landVertex(vertex: LandVertex) -> LandVarying {
  var out: LandVarying;
  out.about = vertex.position + vertex.piece.xyz;
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  out.clip.z *= vertex.piece.w;
  out.level = vertex.level;
  out.normal = vertex.normal.xyz;
  out.cover = vertex.cover.xyz;
  return out;
}

/// The ground's colour \`level\` metres above the sea, by its stops.
fn groundColour(level: f32) -> vec3f {
  var colour = GROUND_STOPS[0].rgb;
  for (var i = 1; i < GROUND_STOP_COUNT; i++) {
    let below = GROUND_STOPS[i - 1].w;
    let stop = GROUND_STOPS[i];
    colour =
      mix(
        colour,
        stop.rgb,
        clamp((level - below) / (stop.w - below), 0.0, 1.0),
      );
  }
  return colour;
}

/// The share of a pixel \`level\` metres above the sea leaves above the
/// waterline. Ground under the sea lies level with it, where the sea's layer
/// is what draws, so the land covers none of it.
fn ashore(level: f32) -> f32 {
  return clamp(0.5 + level / max(fwidth(level), 1e-6), 0.0, 1.0);
}

@fragment
fn landFragment(in: LandVarying) -> @location(0) vec4f {
  let shore = ashore(in.level);
  // A grazing pixel can be long down the slope and still narrow across
  // it. Keep the area-equivalent width, limited to a 4:1 footprint.
  let dx = length(dpdx(in.about));
  let dy = length(dpdy(in.about));
  let footprint = max(sqrt(dx * dy), 0.5 * max(dx, dy));
  tellLand(in.about, footprint);
  let normal = normalize(in.normal);
  let zenith =
    normalize(frame.zenith.xyz * (PLANET_RADIUS + frame.zenith.w) + in.about);
  let away = length(in.about);
  let lean = normal - zenith * dot(normal, zenith);
  // The mesh's normal, its lean drawn out with distance.
  let shape =
    normalize(normal + lean * smoothstep(FAR_FROM, FAR_TO, away) * FAR_RELIEF);
  var ground: LandGround;
  ground.level = in.level;
  ground.belt = beltOver(zenith);
  ground.zone = zoneOf(ground.belt, in.level);
  ground.stops = groundColour(in.level);
  ground.steep = clamp(1.0 - dot(normal, zenith), 0.0, 1.0);
  ground.cover = in.cover.x;
  ground.sand = in.cover.y;
  ground.rocky = in.cover.z;
  ground.poleward = lean.y * sign(zenith.y);
  ground.away = away;
  ground.footprint = footprint;
  let bands = landBands(ground);
  // A dune's slip face narrower than a pixel draws as a pen stroke, so from
  // afar bare sand leans toward level and a dune field is soft light and
  // shade.
  let face =
    normalize(
      mix(
        shape,
        zenith,
        bands.rippled * smoothstep(0.3, 4.0, footprint) * 0.75,
      ),
    );
  let slope = surfaceSlope(in.about, footprint, bands.stone, bands.rippled);
  let tangent = slope - face * dot(face, slope);
  let lit = normalize(face - tangent * (1.0 - bands.wet * 0.75));
  let turf =
    ground.belt.keeps
      * (1.0 - bands.stone)
      * (1.0 - ground.sand)
      * (1.0 - smoothstep(300.0, 800.0, ground.zone));
  let albedo = bands.colour * groundGrain(in.about, footprint, turf);
  var surface = matteInAir(albedo, lit, zenith, in.about, in.level);
  // A thin film on the exposed shore picks up sky light, even when
  // the bank faces away from the sun.
  let sheenReach = 600.0;
  if (bands.wet > 0.0 && away < sheenReach && in.level > 0.0) {
    let ray = normalize(in.about);
    let bounce = reflect(ray, lit);
    let sheen =
      bands.wet
        * fresnel(max(dot(-ray, lit), 0.0))
        * smoothstep(0.0, 0.25, dot(zenith, bounce))
        * (1.0 - smoothstep(80.0, sheenReach, away));
    surface = mix(surface, airSky(bounce) + nightSky(bounce), sheen * 0.34);
  }
  let seen = underwater(surface, max(-in.level, 0.0), in.about);
  return vec4f(throughAir(seen, in.about), shore);
}
`,
  FRAME_BLOCK,
  AIR_LIT,
  AIR_LIGHT,
  WATER_LIGHT,
  LAND_BANDS,
  LAND_BELT,
  LAND_CONSTANTS,
  LAND_GROUND,
  LAND_NOISE,
  UNDERWATER,
);
