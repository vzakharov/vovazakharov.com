// Generated from clouds-cirrus.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIGHT } from '@/nature/shared/air';
import { CLOUD_PHASE } from '@/nature/shared/sky';

import { FRAME_BLOCK, LAMPS, RAY } from '@/island/shared/frame';

import { CLOUDS_BLOCK } from './clouds-block.shader.generated';
import { CLOUDS_FIELD } from './clouds-field.shader.generated';
import { CLOUDS_LIT } from './clouds-lit.shader.generated';
import { CLOUDS_NUMBERS } from './clouds-numbers';
import { CLOUDS_SPAN } from './clouds-span.shader.generated';

export const CLOUDS_CIRRUS = wgsl(
  'island/pages/island/ui/real/clouds/clouds-cirrus',
  /* wgsl */ `
/// The ice cloud's sheet where \`dir\` crosses it: streaks drawn out along one
/// of the planet's axes, broken by a second swell crossing them, in the
/// patches the weather leaves them.
fn cirrusOn(dir: vec3f, cosine: f32) -> Clouded {
  let none = Clouded(vec3f(0.0), 1.0, 0.0);
  let h = frame.zenith.w;
  let sheet = sphereCrossings(cosine, CIRRUS_HEIGHT);
  let ground = sphereCrossings(cosine, 0.0);
  let t = select(sheet.y, sheet.x, h > CIRRUS_HEIGHT);
  let blocked = ground.y > ground.x && ground.x > 0.0 && ground.x < t;
  if (sheet.y <= sheet.x || t <= 0.0 || t > DECK_REACH || blocked) {
    return none;
  }
  let about = dir * t;
  let centre = frame.zenith.xyz * (PLANET_RADIUS + h) + about;
  let footprint = t * pixelSpan();
  let weather = weatherAt(about, normalize(centre), footprint);
  if (weather.ice <= 0.0) {
    return none;
  }
  let streak =
    noiseOn(
      CLOUDS_SWELL,
      about,
      vec3f(1.0, 6.0, 6.0),
      footprint,
      SHAPE_TEXELS,
      false,
    );
  // One lattice lays its tiles in rows seen from far; the same swell read
  // again along turned axes shares none of its repeats, so the sum has none.
  let crossed =
    noiseAt(
      CLOUDS_CROSSED,
      CLOUDS_CROSS_TURN * deckTurned(about),
      vec3f(1.0, 6.0, 6.0),
      footprint,
      SHAPE_TEXELS,
      false,
    );
  // A veil this thin is hardly seen from within a few kilometres of it.
  let veil = mix(0.1, 1.0, smoothstep(1000.0, 6000.0, abs(h - CIRRUS_HEIGHT)));
  let thin =
    0.45
      * veil
      * weather.ice
      * smoothstep(0.48, 0.72, 0.5 * streak.r + 0.5 * crossed.b);
  if (thin <= 0.0) {
    return none;
  }
  let lift = dot(normalize(centre), air.sun);
  let sun = airSunlight(CIRRUS_HEIGHT, lift);
  let sky = airSkylight(CIRRUS_HEIGHT, lift) + cloudNight(lift);
  let phase = 0.6 * henyeyCloud(dot(dir, air.sun), 0.75) + 0.4;
  let reach = airReach(dir, t);
  let light = thin * (sun * phase / (4.0 * PI) * 1.6 + sky / PI * 0.5);
  return Clouded(light * reach.kept + reach.glow * thin, 1.0 - thin, t);
}
`,
  FRAME_BLOCK,
  LAMPS,
  RAY,
  AIR_LIGHT,
  CLOUD_PHASE,
  CLOUDS_BLOCK,
  CLOUDS_FIELD,
  CLOUDS_LIT,
  CLOUDS_NUMBERS,
  CLOUDS_SPAN,
);
