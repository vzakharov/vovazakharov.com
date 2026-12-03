/**
 * Draws worlds' rivers: per world, two equirectangular maps of the same size —
 * north up — the shaded relief with the rivers drawn over it by discharge and
 * the lakes filled: under a metre of rain a year everywhere
 * (`world-<N>-before.png`) and under the world's climate, which rains less
 * what evaporates and dries the lakes it cannot keep (`world-<N>-after.png`);
 * prints what each network costs and holds.
 *
 * Usage: pnpm rivers:island [<world…>] [--width 1440] [--level 9]
 *        [--least <m³/s>] [--lake 40]
 *        [--out docs/remove-before-merging/frames/rivers]
 *   Worlds default to 1 and 0. A world whose land is a small part of it is
 *   drawn framed on that land. `--level` is the drainage grid's: `2^level`
 *   cells along a cube face's edge. `--least` is the discharge a river is
 *   drawn from, by default what the land's mean runoff gathers over a square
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
  buildClimate,
  buildDrainage,
  cellAt,
  cellCentre,
  cellCount,
  climateAt,
  course,
  deltaArms,
  detailedCoast,
  heightAtSphere,
  lakes,
  NOWHERE,
  openSphereWorld,
  type Reach,
  reaches,
  riverWidth,
  sampleSphereField,
  SECONDS_A_YEAR,
  shed,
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
    lake: { type: 'string', default: '40' },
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
/** A river running straight to the sea within this many cells of its head is left undrawn. */
const STUB_CELLS = 4;
/** The ground the climate reads is drawn without bends shorter than this, metres. */
const CLIMATE_CUT_METRES = 50_000;
/** The part of a cell's bends that scales its fall across flat ground. */
const WANDER_PART = 1000;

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

/** Inks the pixels whose centres lie within `radius` pixels of `(cx, cy)`. */
function stamp(pixels: Uint8Array, cx: number, cy: number, radius: number) {
  const reach = Math.ceil(radius) + 1;
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const y = Math.round(cy) + dy;
      if (y < 0 || y >= height) continue;
      const x = Math.round(cx) + dx;
      if (x < 0 || x >= width) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 > radius * radius) continue;
      pixels[y * width + x] = RIVER_INK;
    }
  }
}

const ending = (rivers: readonly Reach[], into: Reach['into']) =>
  rivers.filter((r) => r.into === into).length;

type Sheds = NonNullable<Parameters<typeof buildDrainage>[2]>['shed'];

async function draw(world: string) {
  let start = performance.now();
  const { field, seed } = await openSphereWorld(world);
  const coast = detailedCoast((p) => sampleSphereField(field, p), seed);
  say(`World ${world}: built in ${(performance.now() - start).toFixed(0)} ms`);

  const level = options.level;
  const cellMetres = (Math.PI * R) / 2 / 2 ** level;
  const bends = worldBends(world);
  const table = buildClimate((p) =>
    heightAtSphere(coast, seed, p, CLIMATE_CUT_METRES),
  );
  const cellGround = Float32Array.from(
    { length: cellCount(level) },
    (_, cell) =>
      heightAtSphere(coast, seed, cellCentre(level, cell), cellMetres),
  );
  const land: Vec3[] = [];
  for (const [cell, standing] of cellGround.entries())
    if (standing > 0) land.push(cellCentre(level, cell));
  view = framed(land);
  const pixelMetres = (view.span * R) / width;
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
  const bare = relief(ground, pixelMetres);

  /** The map of the rivers and lakes the land holds under `sheds`. */
  const charted = (name: string, sheds?: Sheds): Uint8Array => {
    start = performance.now();
    const drainage = buildDrainage(
      (p) => cellGround[cellAt(level, p)] ?? 0,
      level,
      {
        wander: (cell) => bends(cell, WANDER_PART),
        lakeDepth: options.lake,
        ...(sheds && { shed: sheds }),
      },
    );
    say(
      `  ${name}: drainage at level ${level} (${cellCount(level)} cells of ${(cellMetres / 1000).toFixed(0)} km, ${drainage.order.length} of land) in ${(performance.now() - start).toFixed(0)} ms, the ground read apart`,
    );
    let toSea = 0;
    for (const [cell, to] of drainage.receiver.entries()) {
      if (to !== NOWHERE && (drainage.ground[to] ?? 0) <= 0)
        toSea += drainage.discharge[cell] ?? 0;
    }
    const landMetres = drainage.order.length * cellMetres ** 2;
    const meanRunoff = (toSea * SECONDS_A_YEAR) / landMetres;
    const least =
      options.least ??
      ((RIVER_SPACING * pixelMetres) ** 2 * meanRunoff) / SECONDS_A_YEAR;
    const rivers = reaches(drainage, least);
    const drowned = lakes(drainage);
    const ends = (into: Reach['into']) => ending(rivers, into);
    let largest = 0;
    for (const r of rivers) largest = Math.max(largest, r.discharge);
    say(
      `  ${rivers.length} reaches: ${ends('sea')} into the sea, ${ends('lake')} into a lake, ${ends('pan')} into a dry pan, ${ends('river')} into a river; the largest carries ${largest.toFixed(0)} m³/s and is ${riverWidth(largest).toFixed(0)} m wide, the least drawn ${least.toFixed(0)}; ${(meanRunoff * 1000).toFixed(0)} mm a year reach the sea; ${drowned.length} lakes, ${drowned.filter((l) => l.outlet === NOWHERE).length} of them closed; ${(pixelMetres / 1000).toFixed(1)} km a pixel`,
    );

    const pixels = new Uint8Array(bare);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const n = y * width + x;
        if (pixels[n] === SEA_INK) continue;
        if (drainage.lake[cellAt(level, direction(x, y))] !== NOWHERE)
          pixels[n] = LAKE_INK;
      }
    }
    const joined = new Set(rivers.map(({ cells }) => cells.at(-1)));
    for (const reach of rivers) {
      const stub =
        reach.into === 'sea' &&
        reach.cells.length <= STUB_CELLS &&
        !joined.has(reach.cells[0]);
      if (stub) continue;
      const radius = 0.55 * (reach.discharge / least) ** 0.27;
      for (const line of [
        course(level, reach, bends),
        ...deltaArms(level, reach, bends, least),
      ]) {
        for (let k = 0; k + 1 < line.length; k += 1) {
          const [x0, y0] = pixelOf(line[k] ?? [1, 0, 0]);
          const [x1, y1] = pixelOf(line[k + 1] ?? [1, 0, 0]);
          if (Math.abs(x1 - x0) > width / 2) continue;
          const span = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1;
          for (let s = 0; s <= span; s += 1) {
            const t = s / span;
            stamp(pixels, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius);
          }
        }
      }
    }
    return pixels;
  };

  const before = charted('a metre of rain everywhere');
  const after = charted("the climate's rain", (p, standing) => {
    const { rain, temperature, snowLine } = climateAt(table, p, standing);
    const split = shed(rain, temperature);
    return standing > snowLine ? { ...split, loss: 0 } : split;
  });
  await write(`world-${world}-before.png`, before);
  await write(`world-${world}-after.png`, after);
}

await Promise.all(worlds.map(async (world) => draw(world)));
