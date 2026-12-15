// Generated from land-noise.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAND_CONSTANTS } from './land-constants';

export const LAND_NOISE = wgsl(
  'island/pages/island/ui/real/land-noise',
  /* wgsl */ `
/// What the land's pipelines read as group 1, binding 0.
struct LandBlock {
  /// The world's lattice shift in xyz, the eye's phase in a sand ripple in w.
  shift: vec4f,
  /// Where the eye lies in each octave's lattice, cells within \`LATTICE_WRAP\`:
  /// a fragment's place is this plus its turned offset from the eye.
  anchors: array<vec4f, LAND_OCTAVE_COUNT>,
}

@group(1) @binding(0) var<uniform> land: LandBlock;

/// One octave at a fragment, as an eye that far tells it.
struct LandOctave {
  /// The noise, -1 to 1, gone to 0 — its mean — as its wave nears a pixel's
  /// width.
  value: f32,
  /// How much of the wave the eye tells apart, 1 near and 0 past a pixel.
  told: f32,
  /// The noise for drawing an edge through: gone to its mean while its wave
  /// is still several pixels wide, since a threshold turns a wave nearer a
  /// pixel into speckle.
  edging: f32,
  /// How much of the wave \`edging\` keeps, 1 near and 0 at a few pixels.
  edged: f32,
  /// Slope per cell in the planet's axes, filtered before it catches light.
  slope: vec3f,
}

/// A weight for each octave, coarsest first: country, region, district, hill,
/// field, slope, patch, step, hand, grain.
alias LandParts = array<f32, LAND_OCTAVE_COUNT>;

/// A sum of octaves, and how much of it an eye this far no longer tells: what
/// an edge drawn through it widens by.
struct Ragged {
  sum: f32,
  lost: f32,
}

/// The octaves at the fragment \`tellLand\` was last called for; one it was not
/// asked to read is quiet, all of it lost.
var<private> landOctaves: array<LandOctave, LAND_OCTAVE_COUNT>;

const OCTAVE_COUNTRY = 0;
const OCTAVE_REGION = 1;
const OCTAVE_DISTRICT = 2;
const OCTAVE_HILL = 3;
const OCTAVE_FIELD = 4;
const OCTAVE_SLOPE = 5;
const OCTAVE_PATCH = 6;
const OCTAVE_STEP = 7;
const OCTAVE_HAND = 8;
const OCTAVE_GRAIN = 9;

/// How far an octave's lattice is pushed about by the next coarser one's
/// slope, cells: enough that no cell's square outline shows through a border
/// drawn along the noise.
const LATTICE_WARP = 0.22;

fn latticeWrapped(cells: vec3f) -> vec3f {
  return cells - floor(cells / LATTICE_WRAP) * LATTICE_WRAP;
}

/// A lattice point's value, 0 to 1, the open world's own.
fn latticeValue(point: vec3f) -> f32 {
  var folded = fract((point + land.shift.xyz) * 0.1031);
  folded += dot(folded, folded.zyx + 31.32);
  return fract((folded.x + folded.y) * folded.z);
}

/// Value noise over \`at\`, a cell a unit: its slope in \`xyz\` and the noise, -1
/// to 1, in \`w\`. Cells repeat after \`LATTICE_WRAP\`, far past where a wave of
/// them is still told apart.
fn latticeNoise(at: vec3f) -> vec4f {
  let cell = floor(at);
  let within = at - cell;
  let eased = within * within * (3.0 - 2.0 * within);
  let easing = 6.0 * within * (1.0 - within);
  let low = latticeWrapped(cell);
  let high = latticeWrapped(cell + 1.0);
  let a = latticeValue(low);
  let b = latticeValue(vec3f(high.x, low.y, low.z));
  let c = latticeValue(vec3f(low.x, high.y, low.z));
  let d = latticeValue(vec3f(high.x, high.y, low.z));
  let e = latticeValue(vec3f(low.x, low.y, high.z));
  let f = latticeValue(vec3f(high.x, low.y, high.z));
  let g = latticeValue(vec3f(low.x, high.y, high.z));
  let h = latticeValue(high);
  let kx = b - a;
  let ky = c - a;
  let kz = e - a;
  let kxy = a - b - c + d;
  let kyz = a - c - e + g;
  let kzx = a - b - e + f;
  let kxyz = b + c + e + h - a - d - f - g;
  let x = eased.x;
  let y = eased.y;
  let z = eased.z;
  let value =
    a
      + kx * x
      + ky * y
      + kz * z
      + kxy * x * y
      + kyz * y * z
      + kzx * z * x
      + kxyz * x * y * z;
  let slope =
    vec3f(
      kx + kxy * y + kzx * z + kxyz * y * z,
      ky + kyz * z + kxy * x + kxyz * z * x,
      kz + kzx * x + kyz * y + kxyz * x * y,
    ) * easing;
  return vec4f(slope * 2.0, value * 2.0 - 1.0);
}

fn landCell(about: vec3f, i: i32) -> vec3f {
  return land.anchors[i].xyz + about * LAND_TURNS[i] / LAND_CELLS[i];
}

/// Reads the visible octaves at a fragment \`about\` metres from the
/// eye whose pixel covers \`footprint\` metres of ground, each faded out before
/// its wave is as narrow as a pixel, so far ground neither shimmers nor draws
/// a moiré.
fn tellLand(about: vec3f, footprint: f32) {
  var coarser = vec3f(0.0);
  for (var i = 0; i < LAND_OCTAVE_COUNT; i++) {
    let cell = LAND_CELLS[i];
    let cutoff = cell / 2.5;
    // Private storage starts at zero. Finer cells can only be smaller.
    if (footprint >= cutoff) {
      break;
    }
    let sample = latticeNoise(landCell(about, i) + coarser * LATTICE_WARP);
    coarser = sample.xyz;
    let told = 1.0 - smoothstep(cell / 8.0, cutoff, footprint);
    let edged = 1.0 - smoothstep(cell / 24.0, cell / 7.0, footprint);
    landOctaves[i] =
      LandOctave(
        sample.w * told,
        told,
        sample.w * edged,
        edged,
        LAND_TURNS[i] * sample.xyz * edged,
      );
  }
}

/// Relief by material. Project onto the surface after mixing so the same
/// grain wraps a cliff and its foot. The wind combs only dry, open sand.
fn surfaceSlope(about: vec3f, footprint: f32, stone: f32, sand: f32) -> vec3f {
  let coarse =
    landOctaves[OCTAVE_PATCH].slope * 0.038 + landOctaves[OCTAVE_STEP].slope * 0.075;
  let fine =
    landOctaves[OCTAVE_HAND].slope * 0.1 + landOctaves[OCTAVE_GRAIN].slope * 0.14;
  let broken = coarse * (1.0 + stone * 1.8) + fine * (1.0 + stone * 0.6);
  let visible =
    1.0 - smoothstep(RIPPLE_LENGTH / 7.0, RIPPLE_LENGTH / 2.5, footprint);
  var ripples = vec3f(0.0);
  if (visible * sand > 0.0) {
    let phase =
      land.shift.w
        + dot(about, RIPPLE_WIND) / RIPPLE_LENGTH
        + landOctaves[OCTAVE_STEP].value * 1.7
        + landOctaves[OCTAVE_HAND].value * 0.38;
    ripples = RIPPLE_WIND * (0.17 * visible * sin(6.2831853 * phase));
  }
  return mix(broken, broken * 0.26 + ripples, sand);
}

/// Fine flecks in the soil and strands in turf. The grain anchor is
/// already wrapped. Whole multiples make both lattices meet at its seam.
/// The hand-scale slope bends them into clumps without a texture seam
/// where ground turns up into a steep bank.
fn groundGrain(about: vec3f, footprint: f32, turf: f32) -> f32 {
  let cell = LAND_CELLS[OCTAVE_GRAIN];
  let cutoff = 0.4;
  if (footprint > cutoff * cell) {
    return 1.0;
  }
  let at = landCell(about, OCTAVE_GRAIN);
  let bend =
    landOctaves[OCTAVE_HAND].slope + landOctaves[OCTAVE_GRAIN].slope * 0.3;
  let clumps = landOctaves[OCTAVE_HAND].value + landOctaves[OCTAVE_STEP].value;
  let growing = turf * smoothstep(-0.65, 0.5, clumps);
  let stalks = latticeNoise(at * vec3f(3.0, 1.0, 2.0) + bend).w;
  let resolved = 1.0 - smoothstep(0.06, cutoff, footprint / cell);
  let tips = smoothstep(0.12, 0.48, stalks) - 0.24;
  let blades = mix(0.38 * stalks, tips * 0.86, growing);
  let grit = 1.0 - smoothstep(0.02, 0.09, footprint / cell);
  var specks = 0.0;
  if (grit > 0.0) {
    specks = latticeNoise(at * 5.0 + bend.yzx).w * grit;
  }
  return max(0.24, 1.0 + blades * resolved + specks * 0.46);
}

/// \`parts\` summed for drawing an edge through.
fn raggedBy(parts: LandParts) -> Ragged {
  var ragged = Ragged(0.0, 0.0);
  for (var i = 0; i < LAND_OCTAVE_COUNT; i++) {
    ragged.sum += landOctaves[i].edging * parts[i];
    ragged.lost += (1.0 - landOctaves[i].edged) * abs(parts[i]) * 0.5;
  }
  return ragged;
}

/// \`parts\` summed for a shape drawn through them near the eye — a clump, a
/// stone — told to twice the distance \`raggedBy\` is, where an edge of it is
/// still wider than a pixel.
fn shapedBy(parts: LandParts) -> Ragged {
  var shaped = Ragged(0.0, 0.0);
  for (var i = 0; i < LAND_OCTAVE_COUNT; i++) {
    shaped.sum += landOctaves[i].value * parts[i];
    shaped.lost += (1.0 - landOctaves[i].told) * abs(parts[i]) * 0.5;
  }
  return shaped;
}

/// \`x\` plus \`by\`'s noise, 0 under \`low\` and 1 over \`high\`, the edge as wide
/// again as what of \`by\` is lost.
fn edgeBy(x: f32, low: f32, high: f32, by: Ragged) -> f32 {
  return smoothstep(low - by.lost, high + by.lost, x + by.sum);
}

/// A noise's own patches: 0 where \`parts\` sum under \`low\`, 1 over \`high\`.
fn patchesOf(low: f32, high: f32, parts: LandParts) -> f32 {
  return edgeBy(0.0, low, high, raggedBy(parts));
}

/// A surface's brightness mottled by \`parts\`, about 1.
fn mottledBy(parts: LandParts) -> f32 {
  var sum = 1.0;
  for (var i = 0; i < LAND_OCTAVE_COUNT; i++) {
    sum += landOctaves[i].value * parts[i];
  }
  return sum;
}

/// One octave's noise as an eye this far tells it.
fn octaveValue(octave: i32) -> f32 {
  return landOctaves[octave].value;
}
`,
  LAND_CONSTANTS,
);
