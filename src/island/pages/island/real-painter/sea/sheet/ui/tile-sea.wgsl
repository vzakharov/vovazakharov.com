// The sea over the tiles: each tile's sheet of still water, carrying the
// height of the ground under it, so the water near a shore shows its bed and
// meets the land where the land's own triangles do.

import package::island::shared::frame::frame_block::{frame};
import super::planet_sea::seaLight;
import package::island::pages::island::real_painter::sea::waves::ui::sea_block::{sea};

/// How far above the water, metres, the ground may stand under a pixel of the
/// sheet still drawn: the land hides that much of it, and no sample between
/// the two is left bare.
const UNDER_LAND = 0.5;

struct TileSeaVertex {
  /// Metres about the tile's centre.
  @location(0) position: vec3f,
  /// The ground's height above the sea under the vertex.
  @location(1) bed: f32,
  /// The piece's own: its centre in metres about the eye, and in w what its
  /// clip depth is scaled by, under one for a stand-in drawn behind.
  @location(2) piece: vec4f,
}

struct TileSeaVarying {
  @builtin(position) clip: vec4f,
  @location(0) about: vec3f,
  @location(1) bed: f32,
}

@vertex
fn tileSeaVertex(vertex: TileSeaVertex) -> TileSeaVarying {
  var out: TileSeaVarying;
  out.about = vertex.position + vertex.piece.xyz;
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  out.clip.z *= vertex.piece.w;
  out.bed = vertex.bed;
  return out;
}

@fragment
fn tileSeaFragment(in: TileSeaVarying) -> @location(0) vec4f {
  let across = dpdx(in.about);
  let down = dpdy(in.about);
  if (in.bed > UNDER_LAND) {
    discard;
  }
  let normal = normalize(frame.zenith.xyz * sea.eye.x + in.about);
  return
    vec4f(seaLight(in.about, normal, across, down, max(-in.bed, 0.0)), 1.0);
}
