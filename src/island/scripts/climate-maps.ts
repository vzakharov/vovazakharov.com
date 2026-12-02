/**
 * Draws worlds' climates: per world, equirectangular maps of the year's mean
 * temperature, the rain, the snow line and the biomes as the land would look
 * from orbit — north up, Greenwich in the middle, a graticule every 30° —
 * and orthographic globes of the biomes; prints what the table and a call
 * cost.
 *
 * Usage: pnpm climate:island [<world…>] [--width 1440] [--cell 0.5]
 *        [--globe 640] [--out docs/remove-before-merging/frames/climate]
 *   Worlds default to 0 and 1. Earth's globes look down over the Atlantic and
 *   over Asia; any other world's over its land's middle.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';

import { latLonToUnit, type Vec3 } from '@/island/shared/globe';
import {
  type Biome,
  BIOMES,
  buildClimate,
  type Climate,
  climateAt,
  detailedCoast,
  heightAtSphere,
  openSphereWorld,
  OUR_WORLD,
  type RingGrid,
  sampleSphereField,
} from '@/island/entities/terrain';

import {
  alongRamp,
  type Colour,
  dithered,
  mixed,
  type RgbImage,
} from './lib/climate-paint';
import { globeSamples, OFF_DISK } from './lib/globe-view';
import { encodeIndexedPng } from './lib/indexed-png';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: 'string', default: '1440' },
    cell: { type: 'string', default: '0.5' },
    globe: { type: 'string', default: '640' },
    out: {
      type: 'string',
      default: 'docs/remove-before-merging/frames/climate',
    },
  },
});
const options = z
  .object({
    width: z.coerce.number().int().min(64).multipleOf(2),
    cell: z.coerce.number().positive().max(10),
    globe: z.coerce.number().int().min(64),
    out: z.string().min(1),
  })
  .parse(values);
const worlds = z
  .array(z.string())
  .parse(positionals.length > 0 ? positionals : ['0', '1']);

const DEGREE = Math.PI / 180;
/** The ground the table reads is drawn without bends shorter than this, metres. */
const TABLE_CUT_METRES = 50_000;
const SEA: Colour = [0.03, 0.07, 0.14];
const SPACE: Colour = [0, 0, 0];
const SNOW: Colour = [0.95, 0.96, 0.98];
const GRATICULE: Colour = [0.5, 0.5, 0.5];
/** Each biome's colour from orbit. */
const BIOME_COLOURS: Record<Biome, Colour> = {
  ice: [0.93, 0.95, 0.97],
  tundra: [0.52, 0.49, 0.4],
  taiga: [0.12, 0.22, 0.13],
  temperate: [0.22, 0.38, 0.16],
  steppe: [0.66, 0.58, 0.36],
  desert: [0.86, 0.75, 0.54],
  savanna: [0.58, 0.55, 0.28],
  rainforest: [0.07, 0.27, 0.08],
};
const TEMPERATURE_STOPS: readonly Colour[] = [
  [0.2, 0.1, 0.45],
  [0.2, 0.35, 0.85],
  [0.55, 0.8, 0.95],
  [0.95, 0.95, 0.85],
  [0.95, 0.75, 0.3],
  [0.85, 0.3, 0.15],
  [0.5, 0.05, 0.1],
];
const RAIN_STOPS: readonly Colour[] = [
  [0.55, 0.35, 0.2],
  [0.85, 0.75, 0.45],
  [0.6, 0.8, 0.35],
  [0.15, 0.6, 0.3],
  [0.1, 0.45, 0.65],
  [0.15, 0.15, 0.55],
];
const HEIGHT_STOPS: readonly Colour[] = [
  [0.95, 0.95, 1],
  [0.55, 0.75, 0.95],
  [0.3, 0.6, 0.35],
  [0.75, 0.65, 0.35],
  [0.55, 0.25, 0.15],
];

const width = options.width;
const height = width / 2;
const ringGrid: RingGrid = {
  rows: height,
  columns: width,
  x: Float64Array.from({ length: height }, (_, i) =>
    Math.sin((90 - (180 * (i + 0.5)) / height) * DEGREE),
  ),
  weights: new Float64Array(height),
};
/** Pixel `n`'s direction, the map in grid order: column 0 at Greenwich. */
const direction = (n: number): Vec3 => {
  const i = Math.floor(n / width);
  const j = n - i * width;
  return latLonToUnit({
    lat: (90 - (180 * (i + 0.5)) / height) * DEGREE,
    lon: ((360 * (j + 0.5)) / width) * DEGREE,
  });
};

const say = (line: string) => process.stdout.write(`${line}\n`);
const out = path.resolve(REPO_ROOT, options.out);
await mkdir(out, { recursive: true });

async function write(name: string, image: RgbImage) {
  const file = path.join(out, name);
  await writeFile(file, encodeIndexedPng(dithered(image)));
  say(`Wrote ${path.relative(REPO_ROOT, file)}`);
}

/** A map in grid order drawn Greenwich-centred, with the graticule. */
function flatMap(colourOf: (n: number) => Colour): RgbImage {
  const rgb = new Float32Array(width * height * 3);
  const every = width / 12;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const n = y * width + ((x + width / 2) % width);
      const lined = x % every === 0 || y % every === 0;
      rgb.set(lined ? GRATICULE : colourOf(n), 3 * (y * width + x));
    }
  }
  return { width, height, rgb };
}

/** Globes over each of `centres`, side by side. */
function globes(
  centres: ReadonlyArray<{ lat: number; lon: number }>,
  colourOf: (n: number) => Colour,
): RgbImage {
  const size = options.globe;
  const rgb = new Float32Array(size * centres.length * size * 3);
  const across = size * centres.length;
  for (const [k, centre] of centres.entries()) {
    const cells = globeSamples(ringGrid, centre, size);
    for (const [pixel, cell] of cells.entries()) {
      const y = Math.floor(pixel / size);
      const x = k * size + (pixel % size);
      rgb.set(cell === OFF_DISK ? SPACE : colourOf(cell), 3 * (y * across + x));
    }
  }
  return { width: across, height: size, rgb };
}

const dim = ([r, g, b]: Colour): Colour => [0.45 * r, 0.45 * g, 0.45 * b];

/** Draws world `world`'s maps and globes. */
async function drawWorld(world: string) {
  let start = performance.now();
  const { field, seed } = await openSphereWorld(world);
  const coast = detailedCoast((p) => sampleSphereField(field, p), seed);
  say(`World ${world}: built in ${(performance.now() - start).toFixed(0)} ms`);
  start = performance.now();
  const table = buildClimate(
    (p) => heightAtSphere(coast, seed, p, TABLE_CUT_METRES),
    options.cell,
  );
  say(
    `  climate table ${table.rows} × ${table.columns} (${options.cell}°, ${(table.values.byteLength / 1024).toFixed(0)} KiB) in ${(performance.now() - start).toFixed(0)} ms`,
  );
  const pixelMetres = (2 * Math.PI * 6_371_000) / width;
  const ground = new Float32Array(width * height);
  for (let n = 0; n < ground.length; n += 1)
    ground[n] = heightAtSphere(coast, seed, direction(n), pixelMetres);
  const climates: Climate[] = [];
  start = performance.now();
  for (let n = 0; n < ground.length; n += 1)
    climates.push(climateAt(table, direction(n), ground[n] ?? 0));
  const perCall = ((performance.now() - start) * 1000) / ground.length;
  say(`  climateAt: ${perCall.toFixed(2)} µs a call, direction included`);

  const land = (n: number) => (ground[n] ?? 0) > 0;
  const climate = (n: number): Climate => {
    const c = climates[n];
    if (!c) throw new RangeError(`no pixel ${n}`);
    return c;
  };
  const temperature = (n: number) => {
    const c = alongRamp(TEMPERATURE_STOPS, (climate(n).temperature + 40) / 72);
    return land(n) ? c : dim(c);
  };
  const rain = (n: number) => {
    const c = alongRamp(
      RAIN_STOPS,
      Math.log1p(climate(n).rain / 50) / Math.log1p(4000 / 50),
    );
    return land(n) ? c : dim(c);
  };
  const snowLine = (n: number) => {
    const { snowLine: line } = climate(n);
    const c = alongRamp(HEIGHT_STOPS, line / 6000);
    if (!land(n)) return dim(c);
    return (ground[n] ?? 0) > line ? SNOW : c;
  };
  const biomes = (n: number): Colour => {
    if (!land(n)) return SEA;
    const c = climate(n);
    const ground_ = mixed(
      BIOMES.map((b) => BIOME_COLOURS[b]),
      BIOMES.map((b) => c.biomes[b]),
    );
    const snowShare = Math.min(
      1,
      Math.max(0, ((ground[n] ?? 0) - c.snowLine + 150) / 300),
    );
    return mixed([ground_, SNOW], [1 - snowShare, snowShare]);
  };
  const name = `world-${world}`;
  const centres =
    world === OUR_WORLD
      ? [
          { lat: 20 * DEGREE, lon: -30 * DEGREE },
          { lat: 35 * DEGREE, lon: 90 * DEGREE },
        ]
      : [landMiddle(land)];
  await Promise.all([
    write(`${name}-temperature.png`, flatMap(temperature)),
    write(`${name}-rain.png`, flatMap(rain)),
    write(`${name}-snow-line.png`, flatMap(snowLine)),
    write(`${name}-biomes.png`, flatMap(biomes)),
    write(`${name}-globes.png`, globes(centres, biomes)),
  ]);
}

/** `worlds` one at a time: each holds its pixels' climates in memory. */
async function drawAll([world, ...rest]: readonly string[]): Promise<void> {
  if (world === undefined) return;
  await drawWorld(world);
  await drawAll(rest);
}

await drawAll(worlds);

/** The direction of the land's mean point, as latitude and longitude. */
function landMiddle(land: (n: number) => boolean) {
  let east = 0;
  let up = 0;
  let south = 0;
  for (let n = 0; n < width * height; n += 1) {
    if (!land(n)) continue;
    const [a, b, c] = direction(n);
    const weight = Math.sqrt(1 - b * b);
    east += a * weight;
    up += b * weight;
    south += c * weight;
  }
  return {
    lat: Math.atan2(up, Math.hypot(east, south)),
    lon: Math.atan2(-south, east),
  };
}
