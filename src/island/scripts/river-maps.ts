/**
 * Draws worlds' rivers: per world, two equirectangular maps of the same size —
 * north up — the shaded relief alone
 * (`world-<N>-before.png`) and with the rivers drawn over it by discharge and
 * the lakes filled (`world-<N>-after.png`); prints what the network costs and
 * holds.
 *
 * Usage: pnpm rivers:island [<world…>] [--width 1440] [--level 9]
 *        [--least <m³/s>] [--lake 120] [--out docs/remove-before-merging/frames/rivers]
 *   Worlds default to 1 and 0. A world whose land is a small part of it is
 *   drawn framed on that land. `--level` is the drainage grid's: `2^level`
 *   cells along a cube face's edge. `--least` is the discharge a river is
 *   drawn from, by default what a metre of rain a year gathers over a square
 *   `RIVER_SPACING` pixels across; `--lake` the depth a depression is a lake
 *   from, metres.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';

import {
  type LatLon,
  latLonToUnit,
  R,
  sum,
  unitToLatLon,
  type Vec3,
} from '@/island/shared/globe';
import {
  buildDrainage,
  cellAt,
  cellCentre,
  cellCount,
  course,
  deltaArms,
  detailedCoast,
  heightAtSphere,
  lakes,
  openSphereWorld,
  type Reach,
  reaches,
  riverWidth,
  sampleSphereField,
  SECONDS_A_YEAR,
  worldBends,
} from '@/island/entities/terrain';

import { encodeIndexedPng } from './lib/indexed-png';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: 'string', default: '1440' },
    level: { type: 'string', default: '9' },
    least: { type: 'string' },
    lake: { type: 'string', default: '120' },
    out: {
      type: 'string',
      default: 'docs/remove-before-merging/frames/rivers',
    },
  },
});
const options = z
  .object({
    width: z.coerce.number().int().min(64).multipleOf(2),
    level: z.coerce.number().int().min(2).max(11),
    least: z.coerce.number().positive().optional(),
    lake: z.coerce.number().positive(),
    out: z.string().min(1),
  })
  .parse(values);
const worlds = z
  .array(z.string())
  .parse(positionals.length > 0 ? positionals : ['1', '0']);

type Colour = readonly [number, number, number];

/** How many pixels apart the least rivers drawn run, about. */
const RIVER_SPACING = 9;

const width = options.width;
const height = width / 2;

/** The land's tint at each of these heights, metres, lit flat. */
const TINTS: ReadonlyArray<readonly [metres: number, Colour]> = [
  [0, [172, 196, 150]],
  [200, [196, 208, 160]],
  [500, [218, 212, 168]],
  [1000, [214, 194, 154]],
  [2000, [196, 170, 140]],
  [3000, [186, 168, 156]],
  [4500, [240, 240, 240]],
];
const SHADES = 32;
const SEA_INK = TINTS.length * SHADES;
const RIVER_INK = SEA_INK + 1;
const LAKE_INK = SEA_INK + 2;
const PALETTE: Colour[] = [
  ...TINTS.flatMap(([, [r, g, b]]) =>
    Array.from({ length: SHADES }, (_, s): Colour => {
      const lit = 0.55 + (0.6 * s) / (SHADES - 1);
      const channel = (c: number) => Math.min(255, Math.round(c * lit));
      return [channel(r), channel(g), channel(b)];
    }),
  ),
  [206, 222, 236],
  [24, 70, 160],
  [70, 130, 210],
];

/** The window a map shows: its middle and how much longitude it spans, radians. */
type View = LatLon & { readonly span: number };

const WHOLE: View = { lat: 0, lon: 0, span: 2 * Math.PI };
let view = WHOLE;

/** Pixel `(x, y)`'s direction, a row past a pole reading the pole. */
const direction = (x: number, y: number): Vec3 =>
  latLonToUnit({
    lat: Math.min(
      Math.PI / 2,
      Math.max(
        -Math.PI / 2,
        view.lat + (view.span * (0.5 - (y + 0.5) / height)) / 2,
      ),
    ),
    lon: view.lon + view.span * ((x + 0.5) / width - 0.5),
  });

/** How far east of longitude `from` longitude `lon` lies, the short way round. */
const eastOf = (lon: number, from: number) =>
  Math.atan2(Math.sin(lon - from), Math.cos(lon - from));

/** The fractional pixel of direction `p`. */
function pixelOf(p: Vec3): readonly [x: number, y: number] {
  const { lat, lon } = unitToLatLon(p);
  const east = eastOf(lon, view.lon);
  return [
    (east / view.span + 0.5) * width,
    (0.5 - (2 * (lat - view.lat)) / view.span) * height,
  ];
}

/** The window holding all of `land`'s directions with a margin, the whole world when they span most of it. */
function framed(land: readonly Vec3[]): View {
  let total: Vec3 = [0, 0, 0];
  for (const p of land) total = sum(total, p);
  const middle = unitToLatLon(total);
  let east = 0;
  let north = 0;
  for (const p of land) {
    const { lat, lon } = unitToLatLon(p);
    east = Math.max(east, Math.abs(eastOf(lon, middle.lon)));
    north = Math.max(north, Math.abs(lat - middle.lat));
  }
  const span = 2.3 * Math.max(east, 2 * north);
  return span > 1.6 * Math.PI ? WHOLE : { ...middle, span };
}

const say = (line: string) => process.stdout.write(`${line}\n`);
const out = path.resolve(REPO_ROOT, options.out);
await mkdir(out, { recursive: true });

async function write(name: string, pixels: Uint8Array) {
  const file = path.join(out, name);
  await writeFile(
    file,
    encodeIndexedPng({ width, height, pixels, palette: PALETTE }),
  );
  say(`  wrote ${path.relative(REPO_ROOT, file)}`);
}

/** The shaded relief of `ground`, lit from the north-west. */
function relief(ground: Float32Array, pixelMetres: number): Uint8Array {
  const pixels = new Uint8Array(width * height);
  const at = (x: number, y: number) =>
    ground[
      Math.min(height - 1, Math.max(0, y)) * width + ((x + width) % width)
    ] ?? 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const here = at(x, y);
      if (here <= 0) {
        pixels[y * width + x] = SEA_INK;
        continue;
      }
      const slope =
        (Math.max(0, here) -
          Math.max(0, at(x - 1, y)) +
          (Math.max(0, here) - Math.max(0, at(x, y - 1)))) /
        pixelMetres;
      const lit = Math.min(1, Math.max(0, 0.5 + 12 * slope));
      const band = TINTS.findLastIndex(([metres]) => here >= metres);
      pixels[y * width + x] =
        Math.max(0, band) * SHADES + Math.round(lit * (SHADES - 1));
    }
  }
  return pixels;
}

/** Inks a disc of `radius` pixels at `(cx, cy)`. */
function stamp(pixels: Uint8Array, cx: number, cy: number, radius: number) {
  const reach = Math.ceil(radius);
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      if (dx * dx + dy * dy > radius * radius) continue;
      const y = Math.round(cy) + dy;
      if (y < 0 || y >= height) continue;
      const x = Math.round(cx) + dx;
      if (x < 0 || x >= width) continue;
      pixels[y * width + x] = RIVER_INK;
    }
  }
}

const ending = (rivers: readonly Reach[], into: Reach['into']) =>
  rivers.filter((r) => r.into === into).length;

async function draw(world: string) {
  let start = performance.now();
  const { field, seed } = await openSphereWorld(world);
  const coast = detailedCoast((p) => sampleSphereField(field, p), seed);
  say(`World ${world}: built in ${(performance.now() - start).toFixed(0)} ms`);

  const cellMetres = (Math.PI * R) / 2 / 2 ** options.level;
  start = performance.now();
  const drainage = buildDrainage(
    (p) => heightAtSphere(coast, seed, p, cellMetres),
    options.level,
  );
  say(
    `  drainage at level ${options.level} (${cellCount(options.level)} cells of ${(cellMetres / 1000).toFixed(0)} km, ${drainage.order.length} of land) in ${(performance.now() - start).toFixed(0)} ms`,
  );
  view = framed(
    Array.from(drainage.order, (cell) => cellCentre(options.level, cell)),
  );
  const pixelMetres = (view.span * R) / width;
  const least =
    options.least ?? (RIVER_SPACING * pixelMetres) ** 2 / SECONDS_A_YEAR;
  const rivers = reaches(drainage, { least, lakeDepth: options.lake });
  const drowned = lakes(drainage, options.lake);
  const lake = new Uint8Array(cellCount(options.level));
  for (const { cells } of drowned) for (const cell of cells) lake[cell] = 1;
  const ends = (into: Reach['into']) => ending(rivers, into);
  let largest = 0;
  for (const r of rivers) largest = Math.max(largest, r.discharge);
  say(
    `  ${rivers.length} reaches: ${ends('sea')} into the sea, ${ends('lake')} into a lake, ${ends('river')} into a river; the largest carries ${largest.toFixed(0)} m³/s and is ${riverWidth(largest).toFixed(0)} m wide, the least drawn ${least.toFixed(0)}; ${drowned.length} lakes; ${(pixelMetres / 1000).toFixed(1)} km a pixel`,
  );

  const ground = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      ground[y * width + x] = heightAtSphere(
        coast,
        seed,
        direction(x, y),
        pixelMetres,
      );
    }
  }
  const before = relief(ground, pixelMetres);
  const after = new Uint8Array(before);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const n = y * width + x;
      if (after[n] === SEA_INK) continue;
      if (lake[cellAt(options.level, direction(x, y))] === 1)
        after[n] = LAKE_INK;
    }
  }
  const bends = worldBends(world);
  for (const reach of rivers) {
    const radius = 0.4 + 0.2 * Math.log2(reach.discharge / least);
    for (const line of [
      course(options.level, reach, bends),
      ...deltaArms(options.level, reach, bends, least),
    ]) {
      for (let k = 0; k + 1 < line.length; k += 1) {
        const [x0, y0] = pixelOf(line[k] ?? [1, 0, 0]);
        const [x1, y1] = pixelOf(line[k + 1] ?? [1, 0, 0]);
        if (Math.abs(x1 - x0) > width / 2) continue;
        const span = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1;
        for (let s = 0; s <= span; s += 1) {
          const t = s / span;
          stamp(after, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius);
        }
      }
    }
  }
  await write(`world-${world}-before.png`, before);
  await write(`world-${world}-after.png`, after);
}

await Promise.all(worlds.map(async (world) => draw(world)));
