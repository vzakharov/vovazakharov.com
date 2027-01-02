import { vec3f, wgsl } from '@/gpu/shared/shader';

import { hex, linear } from '@/cube/shared/lib/colour';

import { LOOK_PARTS, STATION_DYES, STATION_LAMPS } from '../model/station-look';

const MEMBERS = LOOK_PARTS.map(([name]) => `  ${name}: u32,`).join('\n');

const READ = LOOK_PARTS.map(([, count], nth) => {
  const under = LOOK_PARTS.slice(0, nth).reduce((all, [, one]) => all * one, 1);
  return `    (number / ${String(under)}u) % ${String(count)}u,`;
}).join('\n');

const CASES = STATION_DYES.map((dyes, nth) => {
  const colours = dyes.map((dye) => vec3f(linear(hex(dye)))).join(', ');
  const label = nth === 0 ? 'default' : `case ${String(nth)}u`;
  return `    ${label}: { return Dyes(${colours}); }`;
}).join('\n');

const LAMPS = STATION_LAMPS.map((shade, nth) => {
  const label = nth === 0 ? 'default' : `case ${String(nth)}u`;
  return `    ${label}: { return ${vec3f(shade)}; }`;
}).join('\n');

/** The parts of a station's look, read from its number, and the colours it is done in. */
export const STATION_PARTS = wgsl(
  'station-parts',
  /* wgsl */ `
/// A station's look, each part by its place among those there are to pick from.
struct Look {
${MEMBERS}
}

fn lookBy(number: u32) -> Look {
  return Look(
${READ}
  );
}

/// What a station's walls are mostly, what is dark about it and what is bright.
struct Dyes {
  wall: vec3f,
  dark: vec3f,
  bright: vec3f,
}

fn dyesOf(look: Look) -> Dyes {
  switch look.dyes {
${CASES}
  }
}

/// The light a station's lamps give, by which of them it has.
fn shadeOfLamps(light: u32) -> vec3f {
  switch light {
${LAMPS}
  }
}
`,
);
