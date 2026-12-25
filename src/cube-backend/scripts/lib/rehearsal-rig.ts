import { type ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  base64url,
  CUBE_BACKEND,
  NEWS,
  type News,
  PRESENCE,
  type Presence,
  SEATED,
  type Seated,
  SEATING,
  type Seating,
} from '@/cube/shared/backend-protocol';
import { encodeAddress, planted, type Pose } from '@/cube/entities/world';

import { sealed } from '@/cube-backend/shared/session';
import { LIFE, type Life } from '@/cube-backend/features/beings';

import {
  pageOnClock,
  readAt,
  REHEARSAL_PATH,
  type RehearsalClock,
} from './rehearsal-clock';

import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import {
  type Browser,
  launch,
  openTab,
  type Tab,
  webGpuFlagsAsked,
} from '@/scene/scripts/lib/cdp';

/** The one origin of this machine the Worker lets a page of in from. */
const SITE = 'http://localhost:3000';

/** An ID, a key or a mark of nobody's, as the backend spells one. */
const anyId = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(32)));

/** Known to this run's own Worker alone, so nothing it seals opens anywhere else. */
const SECRET = anyId();

const STARTS_IN_MS = 180_000;

/** The pages' size. A small one draws the faster on a machine with no GPU. */
const VIEWPORT = { width: 800, height: 500 };

/** The middle of the page, where only the canvas draws. */
const MIDDLE = { x: 200, y: 150, width: 400, height: 200, scale: 1 };

/** More bytes than a PNG of `MIDDLE` takes while the canvas is one flat colour. */
const DRAWN_BYTES = 8000;

const CAPTURED = z.object({ data: z.string() });

const HEARD = z.array(z.union([NEWS, SEATED, PRESENCE]));
const SAT = z.array(SEATING);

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

/** A player's page: its tab, and what a rehearsal does with it. */
export type PlayerPage = ReturnType<typeof playerPage>;

function playerPage(tab: Tab, id: string, clockNow: () => RehearsalClock) {
  /** What the page runs before its own scripts, each opening's in place of the last. */
  const scripts: string[] = [];
  const mark = anyId();
  const press = async (code: string, isDown: boolean) =>
    tab.send('Input.dispatchKeyEvent', {
      type: isDown ? 'keyDown' : 'keyUp',
      code,
      key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    });
  /** Resolves once the page has drawn `frames` more. */
  const drawn = async (frames: number): Promise<void> => {
    const from = await tab.evaluate('window.drawn', z.number());
    await poll(
      async () =>
        tab.evaluate(`window.drawn >= ${String(from + frames)}`, z.boolean()),
      {
        timeoutMs: STARTS_IN_MS,
        everyMs: 50,
        missing: 'The page draws nothing',
      },
    );
  };
  /** Resolves once the canvas shows the rooms, which it does when their shaders are compiled. */
  const shown = async (): Promise<void> => {
    await poll(
      async () => {
        const { data } = CAPTURED.parse(
          await tab.send('Page.captureScreenshot', {
            format: 'png',
            clip: MIDDLE,
          }),
        );
        return Buffer.from(data, 'base64').length > DRAWN_BYTES;
      },
      { timeoutMs: STARTS_IN_MS, everyMs: 200, missing: 'No room was drawn' },
    );
  };
  return {
    id,
    drawn,
    shown,
    ...pick(tab, 'evaluate', 'send'),
    /** Opens the cube anew with the player at `pose`, signed in, and waits for the world to let them in. */
    standAt: async (pose: Pose): Promise<void> => {
      const clock = clockNow();
      const now = readAt(clock, Date.now());
      const session = await sealed(
        SECRET,
        { publicId: id, mark },
        new Date(now),
      );
      const identity = JSON.stringify({ id, session });
      const last = scripts.pop();
      if (last !== undefined) {
        await tab.send('Page.removeScriptToEvaluateOnNewDocument', {
          identifier: last,
        });
      }
      const { identifier } = z.object({ identifier: z.string() }).parse(
        await tab.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `${pageOnClock(clock)};
            if (location.origin === '${SITE}')
              localStorage.setItem('cube.player', ${JSON.stringify(identity)});`,
        }),
      );
      scripts.push(identifier);
      const address = await encodeAddress(planted, {
        hatch: null,
        fell: 1,
        at: pose,
      });
      await tab.send('Page.navigate', { url: 'about:blank' });
      await tab.send('Page.navigate', { url: `${SITE}/cube#${address}` });
      await poll(
        async () =>
          tab.evaluate(
            `(window.told ?? []).some(({ news }) => news === 'answer') && window.drawn > 3`,
            z.boolean(),
          ),
        {
          timeoutMs: STARTS_IN_MS,
          everyMs: 200,
          missing: 'The world never let the page in',
        },
      );
      await shown();
    },
    /** Leaves the cube, as one who closes the page. */
    leave: async (): Promise<void> => {
      await tab.send('Page.navigate', { url: 'about:blank' });
    },
    press: async (code: string): Promise<void> => {
      await press(code, true);
      await press(code, false);
    },
    hold: async (code: string): Promise<void> => {
      await press(code, true);
    },
    release: async (code: string): Promise<void> => {
      await press(code, false);
    },
    click: async (label: string): Promise<void> => {
      await poll(
        async () =>
          tab.evaluate(
            `(() => {
              const button = [...document.querySelectorAll('button')].find(
                ({ textContent }) => textContent === ${JSON.stringify(label)},
              );
              button?.click();
              return button !== undefined;
            })()`,
            z.boolean(),
          ),
        { timeoutMs: 20_000, everyMs: 200, missing: `No button says ${label}` },
      );
    },
    /** All the page has heard since it opened. */
    heard: async (): Promise<Array<News | Seated | Presence>> =>
      tab.evaluate('window.told', HEARD),
    /** All the page has said of what its player does at arcade machines since it opened. */
    sat: async (): Promise<Seating[]> => tab.evaluate('window.sat', SAT),
    shoot: async (file: string): Promise<void> => {
      const { data } = CAPTURED.parse(
        await tab.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 82,
        }),
      );
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      process.stdout.write(`shot ${path.relative(REPO_ROOT, file)}\n`);
    },
  };
}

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
  /** A new player's page, signed in as nobody else. */
  player: () => Promise<PlayerPage>;
};

/**
 * Runs `play` against the site's dev server and the cube's Worker, both this
 * run's own, on a world born for it. A page that reports an error ends it.
 */
export async function rehearsed(
  play: (rig: Rig) => Promise<void>,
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
    const chromium = await launch(webGpuFlagsAsked());
    browser = chromium;
    let clock: RehearsalClock = { real: 0, world: 0, rate: 1 };
    const tabs: Tab[] = [];
    const hurry: Rig['hurry'] = async (at, rate = 0) => {
      clock = { real: Date.now(), world: at, rate };
      const body = JSON.stringify(clock);
      const answer = await fetch(`${CUBE_BACKEND}${REHEARSAL_PATH}`, {
        method: 'POST',
        body,
      });
      if (!answer.ok) throw new Error(await answer.text());
      await Promise.all(
        tabs.map(async (tab) =>
          tab.evaluate(`window.hurry?.(${body})`, z.unknown()),
        ),
      );
      return z.array(LIFE).parse(await answer.json());
    };
    await Promise.race([
      play({
        worldNow: () => readAt(clock, Date.now()),
        hurry,
        player: async () => {
          const tab = await openTab(chromium, (message) => {
            failed.reject(new Error(`A page failed: ${message}`));
          });
          await tab.send('Emulation.setDeviceMetricsOverride', {
            ...VIEWPORT,
            deviceScaleFactor: 1,
            mobile: false,
          });
          tabs.push(tab);
          const id = anyId();
          const page = playerPage(tab, id, () => clock);
          pages.push(page);
          return page;
        },
      }),
      failed.promise,
    ]);
  } catch (error) {
    await Promise.allSettled(
      pages.map(async (page, at) =>
        page.shoot(path.join(REPO_ROOT, `tmp/cube/failed-${String(at)}.jpg`)),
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
