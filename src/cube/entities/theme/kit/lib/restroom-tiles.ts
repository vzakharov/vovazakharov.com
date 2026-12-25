import { vec3f, wgsl } from '@/gpu/shared/shader';

import { hex, linear } from '@/cube/shared/lib/colour';

import { RESTROOM_SCHEMES } from '../model/schemes';

const CASES = RESTROOM_SCHEMES.map(({ tiles }, scheme) => {
  const colours = tiles.map((tile) => vec3f(linear(hex(tile)))).join(', ');
  const label = scheme === 0 ? 'default' : `case ${String(scheme)}u`;
  return `    ${label}: { return Tiled(${colours}); }`;
}).join('\n');

/** The tiles of each of `RESTROOM_SCHEMES`, by its number. */
export const RESTROOM_TILES = wgsl(
  'restroom-tiles',
  /* wgsl */ `
/// What a restroom is tiled in: its walls, the band and skirting round them,
/// and its floor.
struct Tiled {
  wall: vec3f,
  band: vec3f,
  floor: vec3f,
}

fn tiledIn(scheme: u32) -> Tiled {
  switch scheme {
${CASES}
  }
}
`,
);
