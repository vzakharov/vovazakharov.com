/**
 * Times the cube's scene pass on the GPU, at poses from four floors, and
 * compares it with another commit's. Only a real card's times say how fast the
 * cube is, so it is mostly run as `pnpm on:gpu time:cube --against <ref>`; in
 * software it draws a small frame once and says so.
 *
 *   pnpm time:cube                    # this checkout alone
 *   pnpm time:cube --against <ref>    # beside that commit, from a worktree
 *
 * The two take turns, so that a card that warms up slows both. The times are
 * left in `tmp/cube-times/times.json`.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';

import type { Named, WithUrl } from '@/kernel/shared/typings';

import type { Pose } from '@/cube/entities/world';
import { EYE_HEIGHT } from '@/cube/features/player';
import { PLAY_QUERY } from '@/cube/pages/cube/index.node-safe';

import { readied, stage, VIEWPORT } from './lib/cube-page';
import { stretchTimed, timesSchema, TIMING } from './lib/pass-times';

import { flag } from '@/kernel/scripts/lib/argv';
import { withPageServer } from '@/kernel/scripts/lib/page-server';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, openTab, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import type { Browser } from '@/scene/scripts/lib/chromium-process';
import { inTurn, timesInTurn } from '@/scene/scripts/lib/in-turn';
import { median } from '@/scene/scripts/lib/median';
import { watchPageErrors } from '@/scene/scripts/lib/page-errors';
import { isSoftware } from '@/scene/scripts/lib/renderer';

// test-reads: none -- a browser and a worktree, only when run

const OUT = path.join(REPO_ROOT, 'tmp/cube-times');

/** Lets a page draw as fast as it can, which keeps a card at its full clock. */
const UNPACED = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];

const ON_CARD = {
  viewport: { width: 1920, height: 1080 },
  rounds: 3,
  stretch: { settleMs: 1000, enough: 150, longestMs: 2500 },
};
const IN_SOFTWARE = {
  viewport: { width: VIEWPORT.width / 4, height: VIEWPORT.height / 4 },
  rounds: 1,
  stretch: { settleMs: 0, enough: 3, longestMs: 0 },
};

/** A floor, and a coordinate of the room in its middle. */
const FLOORS: ReadonlyArray<readonly [n: number, middle: bigint]> = [
  [3, 2n],
  [8, 64n],
  [20, 262_144n],
  [35, 8_589_934_592n],
];
const POSES: readonly Pose[] = FLOORS.flatMap(([n, middle]) =>
  [0.7, 3.8].map((yaw) => ({
    n,
    x: middle,
    y: middle,
    u: 0.3,
    v: 0.35,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw,
    elevation: -0.1,
  })),
);

/** A checkout being timed, by the address its server answers on. */
type Build = Named & WithUrl;
type Timing = {
  build: string;
  pose: string;
  /** The median scene pass; `null` where the adapter keeps no time. */
  passMs: number | null;
  frameMs: number;
};

const poseName = ({ n, yaw }: Pose) => `floor ${String(n)}, yaw ${String(yaw)}`;

/** Loads `build` in a page of its own and times it at every pose. */
async function round(
  browser: Browser,
  { name, url }: Build,
  { viewport, stretch }: typeof ON_CARD,
): Promise<Timing[]> {
  const failed = Promise.withResolvers<never>();
  failed.promise.catch(() => null);
  const report = (message: string) => {
    failed.reject(new Error(`${name} reported an error:\n${message}`));
  };
  const tab = await openTab(browser, report);
  await watchPageErrors(tab, report);
  await tab.send('Emulation.setDeviceMetricsOverride', {
    ...viewport,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: TIMING });
  await tab.send('Page.navigate', { url: `${url}/cube?${PLAY_QUERY}` });
  const timings: Timing[] = [];
  const drive = async () => {
    await readied(tab);
    await inTurn(POSES, async (pose) => {
      await tab.evaluate(stage(pose), z.unknown(), { awaitPromise: true });
      const { passes, frame } = await tab.evaluate(
        stretchTimed(stretch),
        timesSchema,
        { awaitPromise: true },
      );
      timings.push({
        build: name,
        pose: poseName(pose),
        passMs: passes.length === 0 ? null : median(passes),
        frameMs: frame,
      });
    });
  };
  await Promise.race([drive(), failed.promise]);
  await browser.send('Target.disposeBrowserContext', {
    browserContextId: tab.contextId,
  });
  return timings;
}

/** The adapter WebGPU draws with, as a page is told it. */
async function adapterOf(browser: Browser, origin: string): Promise<string> {
  const tab = await openTab(browser, (message) => {
    process.stderr.write(`${message}\n`);
  });
  await tab.send('Page.navigate', { url: `${origin}/robots.txt` });
  return tab.evaluate(
    `navigator.gpu.requestAdapter().then(({ info }) =>
      [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' '))`,
    z.string(),
    { awaitPromise: true },
  );
}

const inMs = (ms: number | null) =>
  ms === null ? 'untimed' : `${ms.toFixed(2)} ms`;

/**
 * The table of every pose, each build's median round beside the others'. Says
 * how far apart two are only where `isCompared`: a few frames in software differ
 * by tens of percent between two builds that draw alike.
 */
function table(
  builds: readonly Build[],
  timings: readonly Timing[],
  isCompared: boolean,
): string {
  const lines = POSES.map((pose) => {
    const each = builds.map(({ name }) => {
      const mine = timings.filter(
        (timing) => timing.build === name && timing.pose === poseName(pose),
      );
      const passes = mine.flatMap(({ passMs }) => passMs ?? []);
      const passMs = passes.length === 0 ? null : median(passes);
      const frameMs = median(mine.map((timing) => timing.frameMs));
      return { name, passMs, frameMs };
    });
    const [mine, other] = each;
    const change =
      isCompared &&
      mine &&
      other &&
      mine.passMs !== null &&
      other.passMs !== null
        ? `  ${((mine.passMs / other.passMs - 1) * 100).toFixed(1)}%`
        : '';
    const told = each.map(
      ({ name, passMs, frameMs }) =>
        `${name}: pass ${inMs(passMs)}, frame ${inMs(frameMs)}`,
    );
    return `${poseName(pose).padEnd(20)} ${told.join(' | ')}${change}`;
  });
  return `${lines.join('\n')}\n`;
}

async function time(builds: readonly Build[]): Promise<void> {
  const browser = await launch([...WEBGPU_FLAGS, ...UNPACED]);
  try {
    const adapter = await adapterOf(browser, builds[0]?.url ?? '');
    const isInSoftware = isSoftware(adapter);
    const how = isInSoftware ? IN_SOFTWARE : ON_CARD;
    const timings: Timing[] = [];
    await timesInTurn(how.rounds, async (index) =>
      inTurn(index % 2 === 0 ? builds : builds.toReversed(), async (build) => {
        timings.push(...(await round(browser, build, how)));
      }),
    );
    const { width, height } = how.viewport;
    const about = `Drawn by ${adapter} at ${String(width)}×${String(height)}, ${String(how.rounds)} round(s).`;
    const warning = isInSoftware
      ? 'IN SOFTWARE: these times say nothing of how fast a card draws the cube.\n'
      : '';
    process.stdout.write(
      `${about}\n${warning}${table(builds, timings, !isInSoftware)}`,
    );
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(
      path.join(OUT, 'times.json'),
      JSON.stringify({ adapter, isInSoftware, ...how, timings }, null, 2),
    );
  } finally {
    await browser.close();
  }
}

const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: REPO_ROOT, stdio: 'inherit' });

/** Runs `script` with `ref` checked out and installed outside this repository. */
async function withWorktree(
  ref: string,
  script: (root: string) => Promise<void>,
): Promise<void> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'time-cube-'));
  git('worktree', 'add', '--detach', root, ref);
  try {
    execFileSync('pnpm', ['install', '--frozen-lockfile'], {
      cwd: root,
      stdio: 'inherit',
    });
    await script(root);
  } finally {
    git('worktree', 'remove', '--force', root);
  }
}

const against = flag('against');
await withPageServer({ serve: 'dev', site: 'vova' }, async (origin) => {
  const own = { name: 'this', url: origin };
  if (against === undefined) return time([own]);
  return withWorktree(against, async (root) =>
    withPageServer({ serve: 'dev', site: 'vova', root }, async (other) =>
      time([own, { name: against, url: other }]),
    ),
  );
});
