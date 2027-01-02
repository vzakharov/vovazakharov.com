import { type ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { CUBE_BACKEND } from '@/cube/shared/backend-protocol';

import { type Life, lifeSchema } from '@/cube-backend/features/beings';

import { readAt, REHEARSAL_PATH, type RehearsalClock } from './rehearsal-clock';
import {
  anyId,
  type PlayerPage,
  playerPage,
  SECRET,
  SITE,
  STARTS_IN_MS,
} from './rehearsal-page';
import { type RehearsedWoken, WOKEN_PATH } from './rehearsal-woken';

import { BUILD_SWITCHES } from '@/cube/scripts/lib/artifact';
import { WITH_MOUSE } from '@/cube/scripts/lib/cube-page';
import { given } from '@/kernel/scripts/lib/argv';
import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, openTab, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import type { Browser } from '@/scene/scripts/lib/chromium-process';
import { isSoftware, rendererOf } from '@/scene/scripts/lib/renderer';

/** How fast the clock goes in a scene that a card draws, against the machine's. */
const ON_A_CARD = 1;

/**
 * The share of its pixels a side a page is drawn at where no card draws it, but
 * for its shots: it draws some thirty times as many frames a second so. `--full`
 * has it drawn at every pixel throughout.
 */
const SKETCHED = 0.1;

/** Runs `command` as a process group of its own, saying what it said in `log`. */
function started(command: string, args: string[], cwd: string, log: string) {
  const out = fs.openSync(log, 'w');
  const child = spawn(
    path.join(REPO_ROOT, 'node_modules/.bin', command),
    args,
    {
      cwd,
      detached: true,
      stdio: ['ignore', out, out],
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    },
  );
  fs.closeSync(out);
  return child;
}

/** Stops `child` and all it started. */
function stopped({ pid, exitCode }: ChildProcess): void {
  if (pid !== undefined && exitCode === null) process.kill(-pid, 'SIGTERM');
}

const isUp = async (url: string): Promise<boolean> => {
  try {
    const answer = await fetch(url);
    await answer.arrayBuffer();
    return true;
  } catch {
    return false;
  }
};

/** Resolves once `url` answers, which `child` is to see to. */
const upBy = async (url: string, child: ChildProcess, log: string) =>
  poll(
    async () => {
      if (child.exitCode !== null) {
        throw new Error(
          `Nothing serves ${url}: ${fs.readFileSync(log, 'utf8')}`,
        );
      }
      return isUp(url);
    },
    { timeoutMs: STARTS_IN_MS, everyMs: 500, missing: `${url} never answered` },
  );

/** The clock a rehearsal goes by. */
export type Clocked = {
  /** The world's time, in milliseconds since the epoch. */
  worldNow: () => number;
  /**
   * Sets the world's clock to `at`, going `rate` times as fast as the
   * machine's, for the server and every page at once; answers with the beings
   * that are out.
   */
  hurry: (at: number, rate?: number) => Promise<Life[]>;
};

/** What a rehearsal is played with. */
export type Rig = Clocked & {
  /**
   * How fast the clock is to go in a scene that wants `inSoftware` of the
   * machine's where no card draws it: quicker where one does.
   */
  paced: (inSoftware: number) => number;
  /** A new player's page, signed in as nobody else. */
  player: () => Promise<PlayerPage>;
  /** Has a creature come alive out of a player's drawing, which their next page to open hears of. */
  wake: (woken: RehearsedWoken) => Promise<void>;
};

/**
 * Runs `play` against the site's dev server and the cube's Worker, both this
 * run's own, on a world born for it, in a browser started with `flags` too. A
 * page that reports an error ends it.
 */
export async function rehearsed(
  play: (rig: Rig) => Promise<void>,
  flags: readonly string[] = [],
): Promise<void> {
  const kept = fs.mkdtempSync(path.join(os.tmpdir(), 'cube-rehearsal-'));
  const [workerLog, siteLog] = [
    path.join(kept, 'worker.log'),
    path.join(kept, 'site.log'),
  ];
  const processes: ChildProcess[] = [];
  const pages: PlayerPage[] = [];
  let browser: Browser | null = null;
  // In groups of their own, they and the browser outlive a run cut short unless told.
  const cutShort = (signal: NodeJS.Signals): void => {
    for (const child of processes) stopped(child);
    const gone = (): void => {
      process.kill(process.pid, signal);
    };
    Promise.resolve(browser?.close()).then(gone, gone);
  };
  process.once('SIGINT', cutShort).once('SIGTERM', cutShort);
  const failed = Promise.withResolvers<never>();
  failed.promise.catch(() => null);
  try {
    if ((await isUp(SITE)) || (await isUp(CUBE_BACKEND))) {
      throw new Error(
        `${SITE} or ${CUBE_BACKEND} is taken: a rehearsal needs both`,
      );
    }
    const worker = started(
      'wrangler',
      [
        'dev',
        path.join(
          REPO_ROOT,
          'src/cube-backend/scripts/lib/rehearsal-worker.ts',
        ),
        '--config',
        path.join(REPO_ROOT, 'backends/cube/wrangler.jsonc'),
        '--env',
        'preview',
        '--port',
        new URL(CUBE_BACKEND).port,
        '--persist-to',
        path.join(kept, 'state'),
        '--var',
        `CUBE_SECRET:${SECRET}`,
        ...Object.entries(BUILD_SWITCHES).flatMap(([name, value]) => [
          '--define',
          `${name}:${value}`,
        ]),
        '--show-interactive-dev-session=false',
      ],
      REPO_ROOT,
      workerLog,
    );
    processes.push(worker);
    const site = started(
      'next',
      ['dev', '--port', new URL(SITE).port],
      path.join(REPO_ROOT, 'sites/vova'),
      siteLog,
    );
    processes.push(site);
    await Promise.all([
      upBy(CUBE_BACKEND, worker, workerLog),
      upBy(`${SITE}/cube`, site, siteLog),
    ]);
    const chromium = await launch([...WEBGPU_FLAGS, WITH_MOUSE, ...flags]);
    browser = chromium;
    const isSlow = isSoftware(await rendererOf(chromium));
    const detail = isSlow && !given('full') ? SKETCHED : 1;
    let clock: RehearsalClock = { real: 0, world: 0, rate: 1 };
<<<<<<< HEAD
    const tabs: Tab[] = [];
    const told = async (at: string, body: string): Promise<Response> => {
      const answer = await fetch(`${CUBE_BACKEND}${at}`, {
=======
    const hurry: Rig['hurry'] = async (at, rate = 0) => {
      const next = { real: Date.now(), world: at, rate };
      clock = next;
      const answer = await fetch(`${CUBE_BACKEND}${REHEARSAL_PATH}`, {
>>>>>>> origin/main
        method: 'POST',
        body: JSON.stringify(next),
      });
      if (!answer.ok) throw new Error(await answer.text());
<<<<<<< HEAD
      return answer;
    };
    const hurry: Rig['hurry'] = async (at, rate = 0) => {
      clock = { real: Date.now(), world: at, rate };
      const body = JSON.stringify(clock);
      const answer = await told(REHEARSAL_PATH, body);
      await Promise.all(
        tabs.map(async (tab) =>
          tab.evaluate(`window.hurry?.(${body})`, z.unknown()),
        ),
      );
=======
      await Promise.all(pages.map(async (page) => page.goBy(next)));
>>>>>>> origin/main
      return z.array(lifeSchema).parse(await answer.json());
    };
    await Promise.race([
      play({
        paced: (inSoftware) => (isSlow ? inSoftware : ON_A_CARD),
        worldNow: () => readAt(clock, Date.now()),
        hurry,
        wake: async (woken) => {
          await told(WOKEN_PATH, JSON.stringify(woken));
        },
        player: async () => {
          const tab = await openTab(chromium, (message) => {
            failed.reject(new Error(`A page failed: ${message}`));
          });
          const page = playerPage(tab, anyId(), () => clock);
          pages.push(page);
          await page.drawAt(detail);
          return page;
        },
      }),
      failed.promise,
    ]);
  } catch (error) {
    await Promise.allSettled(
      pages.map(async (page, at) =>
        page.caught(path.join(REPO_ROOT, `tmp/cube/failed-${String(at)}.jpg`)),
      ),
    );
    const said = fs.existsSync(workerLog)
      ? fs.readFileSync(workerLog, 'utf8').slice(-4000)
      : '';
    process.stderr.write(`The Worker said:\n${said}\n`);
    throw error;
  } finally {
    await browser?.close();
    for (const child of processes) stopped(child);
    // Both let go of their files a moment after they are told to.
    await sleep(1000);
    fs.rmSync(kept, { recursive: true, force: true });
  }
}
