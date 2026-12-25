/**
 * Shoots stills of `/island` at places, heights, headings and hours you name,
 * in the fine look by default, which `play-island` and `film-descent` — plain
 * — do not reach.
 *
 *   pnpm shoot:island --set beauty                  # build, then shoot the set
 *   pnpm shoot:island --no-build --set beauty       # reuse sites/vova/out
 *   pnpm shoot:island --no-build --shot a:44,10,560,0,15,3
 *   pnpm shoot:island --no-build --look plain --set beauty
 *
 * The backend is WebGL2 by default, where the fine look draws everything but
 * the rippled sea. `--backend webgpu`, which the real look needs, draws on
 * SwiftShader's Vulkan in a container without a GPU, in the first installed
 * Chromium whose WebGPU device survives a canvas (`launch` in `cdp.ts` probes
 * for it), trying `PUPPETEER_EXECUTABLE_PATH` first and saying on stderr when
 * it passes it over.
 *
 * Options: `--world N` (default 0, Earth), `--out <dir>` (default
 * tmp/island-shots), `--size WxH` (default 1600x1000, scale 1), `--look
 * plain|swift|fine|real` (default fine), `--backend webgl2|webgpu` (default webgl2; the
 * run fails when the page draws on the other), `--set <name>` (known: see
 * `SHOT_SETS`), `--burst NxMS` (each shot `N` frames, `<name>-<k>.jpg`, the
 * seeded clock stepped `MS` between them, for motion), `--unsettled MS` (every
 * shot but the first is taken `MS` of wall time after its moves, its tiles not
 * waited for: a shot after a settled one nearby shows the land while it
 * loads), `--clock S` (the seeded clock, which starts at 0, stepped `S`
 * seconds before the first shot: the live page runs on the date's, some
 * 1.8e9, which no float32 holds to the second), `--clouds-share N` (the real
 * look's clouds march one pixel in N×N a frame and carry the rest, which
 * play otherwise leaves whole: `?clouds=N` on the page), `--trees
 * all|near|far|none` (which of the real look's trees are drawn: `?trees=` on
 * the page), `--pan DEG` (each burst frame after the first turns the heading
 * `DEG` degrees further, for a turn's frames), `--fly M` (each burst frame
 * after the first moves the eye `M` metres further along the heading, at the
 * shot's height, for a flight's frames; a turned or flown frame is the one its
 * move drew, the clock left where it stood), and any number of `--shot
 * name:lat,lon,height[,headingDeg[,lookDeg[,hours]]]`. Units: lat, lon, heading
 * (clockwise from north) and look (degrees above the pitch the height gives)
 * are degrees, converted to the radians the hook takes; height is metres;
 * hours are the hook's `setTime` hours past the opening's sun (24 a day). A
 * shot keeps no heading, look or hour from the one before: each sets its own,
 * north, 0 and the opening's hour when omitted, as a fresh page has them.
 *
 * Writes `<out>/<name>.jpg` (quality 85) and prints one line per shot: its
 * last frame's JS time and, in the real look, what that frame cost the GPU's
 * queue. Under software raster a move takes tens of seconds, so run nothing
 * beside it.
 */

import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import type { FrameCounts } from '@/island/shared/frame';
import { LOOKS } from '@/island/shared/play';

import {
  buildExport,
  call,
  openPlay,
  type Screen,
  settle,
  shoot,
  VOVA_EXPORT,
  worldArgument,
} from './lib/play-tab';
import {
  aimOf,
  flown,
  parseBurst,
  parseShot,
  parseSize,
  parseWhole,
  SHOT_SETS,
  shotSpecs,
  type Spot,
} from './lib/shoot-args';

import { flag, given } from '@/kernel/scripts/lib/argv';
import { withPrintOrigin } from '@/kernel/scripts/lib/print-origin';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const JPEG_QUALITY = 85;
/** Frames stepped before the screenshot. */
const FRAMES_PER_SHOT = 2;
/** How long a move gets to bring its tiles in under the software rasterizer. */
const SETTLE_MS = 600_000;
const BACKENDS = ['webgl2', 'webgpu'] as const;
/** The hour a fresh page opens at: `setTime` counts from the opening's sun. */
const OPENING_HOURS = 0;

const gpuCountsSchema = z
  .object({
    draws: z.number(),
    uploads: z.number(),
    uploadBytes: z.number(),
  })
  .nullable() satisfies z.ZodType<FrameCounts | null>;

const oneOf = <Value extends string>(
  name: string,
  values: readonly Value[],
  fallback: Value,
): Value => {
  const asked = flag(name) ?? fallback;
  const found = values.find((value) => value === asked);
  if (found === undefined) {
    throw new Error(`--${name} ${asked}: expected ${values.join('|')}`);
  }
  return found;
};

function requestedShots(): readonly Spot[] {
  const setName = flag('set');
  const set = setName === undefined ? [] : SHOT_SETS[setName];
  if (set === undefined) {
    throw new Error(
      `--set ${String(setName)}: known sets are ${Object.keys(SHOT_SETS).join(', ')}`,
    );
  }
  const shots = [
    ...set,
    ...shotSpecs(process.argv).map((spec) => parseShot(spec)),
  ];
  if (shots.length === 0) {
    throw new Error('Nothing to shoot: give --set <name> or --shot <spec>');
  }
  return shots;
}

async function main(): Promise<void> {
  if (given('help')) {
    process.stdout.write(
      'See the header of src/island/scripts/shoot-island.ts for the options.\n',
    );
    return;
  }
  const world = worldArgument('0');
  const look = oneOf('look', LOOKS, 'fine');
  const backend = oneOf('backend', BACKENDS, 'webgl2');
  const size = parseSize(flag('size') ?? '1600x1000');
  const out = path.resolve(
    flag('out') ?? path.join(REPO_ROOT, 'tmp/island-shots'),
  );
  const shots = requestedShots();
  const burst = parseBurst(flag('burst') ?? '1x0');
  const unsettled = parseWhole('unsettled', 'milliseconds', flag('unsettled'));
  const clock = parseWhole('clock', 'seconds', flag('clock'));
  const cloudsShare = parseWhole(
    'clouds-share',
    'a share',
    flag('clouds-share'),
  );
  const pan = z.coerce.number().pipe(z.number()).optional().parse(flag('pan'));
  const fly = z.coerce.number().pipe(z.number()).optional().parse(flag('fly'));
  const params = new URLSearchParams(
    cloudsShare === undefined ? {} : { clouds: String(cloudsShare) },
  );
  // The page parses it, and fails the shot on a value it cannot draw.
  const trees = flag('trees');
  if (trees !== undefined) params.set('trees', trees);
  const screen: Screen = { name: 'shoot', ...size, ratio: 1, mobile: false };

  buildExport();
  fs.mkdirSync(out, { recursive: true });
  const browser = await launch(backend === 'webgpu' ? WEBGPU_FLAGS : []);
  const errors: string[] = [];
  try {
    await withPrintOrigin(
      { serve: 'export', dir: VOVA_EXPORT },
      async (origin) => {
        const tab = await openPlay(
          browser,
          origin,
          screen,
          errors,
          world,
          params,
        );
        const drawn = await tab.evaluate(call('backend'), z.string());
        if (drawn !== backend) {
          throw new Error(
            `Asked for the ${backend} backend, the page drew on ${drawn}`,
          );
        }
        await tab.evaluate(call('setLook', look), z.unknown());
        if (clock !== undefined) {
          await tab.evaluate(call('step', 1000 * clock), z.unknown());
        }
        let taken = 0;
        await inTurn(shots, async (spot) => {
          const { name, latDeg, lonDeg, height, hours } = spot;
          const aim = aimOf(spot);
          await tab.evaluate(
            call('setTime', hours ?? OPENING_HOURS),
            z.unknown(),
          );
          const place = call('moveTo', latDeg, lonDeg, height);
          const turn = call('turnTo', aim.heading);
          const lookUp = call('lookTo', aim.look);
          if (unsettled !== undefined && taken > 0) {
            // The moves resolve once their tiles are drawn; a failing one
            // rejects in the page, whose errors the run reports.
            await tab.evaluate(
              `(${place}, ${turn}, ${lookUp}, true)`,
              z.boolean(),
            );
            await sleep(unsettled);
          } else {
            await settle(tab, place, `${name} moveTo`, SETTLE_MS);
            await settle(tab, turn, `${name} turnTo`, SETTLE_MS);
            await settle(tab, lookUp, `${name} lookTo`, SETTLE_MS);
          }
          taken += 1;
          const frames = Array.from({ length: burst.count }, (_, k) => k);
          await inTurn(frames, async (k) => {
            const file = path.join(
              out,
              burst.count === 1 ? `${name}.jpg` : `${name}-${String(k)}.jpg`,
            );
            if (pan !== undefined && k > 0) {
              const heading = aim.heading + (k * pan * Math.PI) / 180;
              await settle(
                tab,
                call('turnTo', heading),
                `${name} pan ${String(k)}`,
                SETTLE_MS,
              );
            }
            if (fly !== undefined && k > 0) {
              const { lat, lon } = flown(spot, k * fly);
              await settle(
                tab,
                call('moveTo', lat, lon, height),
                `${name} fly ${String(k)}`,
                SETTLE_MS,
              );
            }
            // A frame that moved is the one its move drew: one more at the same
            // place would carry the last frame whole, which no flight does.
            const moved = k > 0 && (pan !== undefined || fly !== undefined);
            await shoot(
              tab,
              k === 0 ? FRAMES_PER_SHOT : moved ? 0 : 1,
              file,
              k === 0 ? undefined : burst.gapMs,
              { format: 'jpeg', quality: JPEG_QUALITY },
            );
            const times = await tab.evaluate(
              call('frameMs'),
              z.array(z.number()),
            );
            const last = times.at(-1);
            const counts = await tab.evaluate(
              call('gpuCounts'),
              gpuCountsSchema,
            );
            const queued =
              counts === null
                ? ''
                : `  ${String(counts.draws)} draws, ${String(counts.uploads)} writes of ${String(counts.uploadBytes)} B`;
            process.stdout.write(
              `${name}  ${drawn}  ${last === undefined ? 'n/a' : last.toFixed(0)} ms${queued}  ${path.relative(REPO_ROOT, file)}\n`,
            );
          });
        });
      },
    );
  } finally {
    await browser.close();
  }
  if (errors.length > 0) {
    process.stderr.write(`${errors.join('\n')}\n`);
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
}
