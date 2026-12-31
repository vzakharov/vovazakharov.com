import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import type { Outside, Pose } from '@/cube/entities/world';
import {
  type CubePlayHook,
  type InsideSet,
  type OutsideLens,
  type OutsideSet,
  PLAY_HOOK,
  PLAY_QUERY,
} from '@/cube/pages/cube/index.node-safe';

import { flag } from '@/kernel/scripts/lib/argv';
import { withPageServer } from '@/kernel/scripts/lib/page-server';
import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import {
  launch,
  openTab,
  shotOf,
  type Tab,
  WEBGPU_FLAGS,
} from '@/scene/scripts/lib/cdp';
import { inTurn } from '@/scene/scripts/lib/in-turn';
import { watchPageErrors } from '@/scene/scripts/lib/page-errors';

/** The page's viewport, and so a frame's size, where a script names no other. */
export const VIEWPORT = { width: 1280, height: 800 };
/** The viewport of a phone held upright. */
export const PHONE = { width: 390, height: 780 };

/**
 * Has Chromium tell a page of the mouse a desktop has, which a headless one
 * leaves out: the styles that ask for `hover` take it for a touch screen.
 */
export const WITH_MOUSE =
  '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4';

/** Makes the page that `send` reaches a phone's from here on: a small upright touch screen. */
export async function phoned(send: Tab['send']): Promise<void> {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', {
    ...PHONE,
    deviceScaleFactor: 2,
    mobile: true,
  });
}

/** How long the page gets to compile, load and install its hook. */
const HOOK_TIMEOUT_MS = 180_000;
const POLL_MS = 500;
const hook = `window.${PLAY_HOOK}`;

/** A hook method called with `args`, as page source. */
const call = (method: keyof CubePlayHook, ...args: string[]): string =>
  `${hook}.${method}(${args.join(', ')})`;

/** Page source for `value`: its JSON, with every bigint a BigInt literal. */
function source(value: unknown): string {
  if (typeof value === 'bigint') return `${String(value)}n`;
  if (Array.isArray(value))
    return `[${value.map((item) => source(item)).join(', ')}]`;
  if (typeof value === 'object' && value !== null) {
    const members = Object.entries(value).map(
      ([key, member]) => `${JSON.stringify(key)}: ${source(member)}`,
    );
    return `{ ${members.join(', ')} }`;
  }
  return JSON.stringify(value);
}

async function until(tab: Tab, expression: string) {
  await poll(async () => tab.evaluate(`Boolean(${expression})`, z.boolean()), {
    timeoutMs: HOOK_TIMEOUT_MS,
    everyMs: POLL_MS,
    missing: `/cube?${PLAY_QUERY}: ${expression} never held`,
  });
}

/** Waits for the page's hook and its first frame, and answers the adapter that draws it. */
export async function readied(tab: Tab): Promise<string> {
  await until(tab, `typeof ${hook}?.ready === 'function'`);
  await tab.evaluate(call('ready'), z.unknown(), { awaitPromise: true });
  return tab.evaluate(call('adapter'), z.string());
}

/** The hook call that stages a frame, as page source. */
export const stage = (...[pose, among = {}]: Staged): string =>
  call('setPose', source(pose), source(among));

/** What a frame shows, as its file is named, and its instant. */
export type Timed = { what: string; instant: number };

/** What a script does with `/cube` once its hook is up. */
export type CubePage = {
  /** Stages a frame and saves it as `file`, a JPEG by its name or a PNG. */
  shoot: (file: string, ...staged: Staged) => Promise<void>;
  /**
   * Puts the eye outside the cube at `eye`, seeing through `lens` — the
   * page's own where none is given — with `among` set, and saves the frame
   * as `file`.
   */
  shootOutside: (
    file: string,
    eye: Outside,
    lens?: OutsideLens,
    among?: OutsideSet,
  ) => Promise<void>;
  /** Shows the matches' line `prompt`, or none, until the next call. */
  prompt: (prompt: Parameters<CubePlayHook['setMatches']>[0]) => Promise<void>;
  /** Opens the inventory of a player who has `held`. */
  openInventory: (
    held: Parameters<CubePlayHook['openInventory']>[0],
  ) => Promise<void>;
  /** Shows the row of matchboxes of a player who has `held`, and is held still there, one of them `out`. */
  carry: (carried: Parameters<CubePlayHook['carry']>[0]) => Promise<void>;
  /** `phoned`, for this page. */
  asPhone: () => Promise<void>;
  /** Stops the page's clock at `ms` since the epoch. */
  setClock: (ms: number) => Promise<void>;
  /**
   * Shoots each of `frames` in turn, small, and saves them as one sheet,
   * `columns` across, read left to right and top to bottom. Given how wide and
   * tall the `middle` of a frame is, in pixels, it keeps that alone, full size.
   */
  sheet: (
    file: string,
    frames: readonly SheetFrame[],
    columns: number,
    middle?: readonly [number, number],
  ) => Promise<void>;
};

/** What a frame is staged with: the eye's pose, and what is set around it. */
type Staged = readonly [pose: Pose, among?: InsideSet];

/** One frame of a sheet: what it is staged with, the pill's line shown over it, and the instant it is of, the page's own where it says none. */
export type SheetFrame = {
  staged: Staged;
  prompt: Parameters<CubePlayHook['setPill']>[0];
  epochMs?: number;
};

/** How much smaller than the page a sheet's frame is. */
const SHEET_SCALE = 0.3;

/** Page source that tiles the `images` (base64 WebP) `columns` across into one. */
const tiled = (images: readonly string[], columns: number): string => `
  (async () => {
    const images = await Promise.all(${JSON.stringify(images)}.map(async (data) => {
      const image = new Image();
      image.src = 'data:image/webp;base64,' + data;
      await image.decode();
      return image;
    }));
    const [{ width, height }] = images;
    const canvas = document.createElement('canvas');
    canvas.width = width * ${String(columns)};
    canvas.height = height * Math.ceil(images.length / ${String(columns)});
    const context = canvas.getContext('2d');
    images.forEach((image, index) => {
      context.drawImage(
        image,
        (index % ${String(columns)}) * width,
        Math.floor(index / ${String(columns)}) * height,
      );
    });
    return canvas.toDataURL('image/webp', 0.82).split(',')[1];
  })()`;

/**
<<<<<<< HEAD
 * Runs `script` against `/cube?play` on the dev server, in a Chromium that draws
 * on SwiftShader unless a card is rented. Prints the adapter, and fails on any
 * error the page reported. A `viewport` smaller than the usual one draws the
 * faster for it.
=======
 * Runs `script` against `/cube?play` on a dev server of its own, or on the one
 * already up at the origin `--url` names, in a Chromium that draws WebGPU on
 * SwiftShader — so its frames say what the scene draws, not how fast. Prints the adapter, and fails on any error the page reported. A
 * `viewport` smaller than the usual one draws the faster for it.
>>>>>>> origin/main
 */
export async function withCubePage(
  script: (page: CubePage) => Promise<void>,
  viewport = VIEWPORT,
): Promise<void> {
  const browser = await launch([...WEBGPU_FLAGS, WITH_MOUSE]);
  // A page that reported an error may never draw the frame the script waits
  // for, so the first one ends the run rather than the wait's timeout.
  const failed = Promise.withResolvers<never>();
  failed.promise.catch(() => null);
  const report = (message: string) => {
    failed.reject(new Error(`The page reported an error:\n${message}`));
  };
  const drive = async (tab: Tab): Promise<void> => {
    process.stdout.write(`adapter: ${await readied(tab)}\n`);
    /** Runs `set`, a hook call as page source, to its end. */
    const run = async (set: string): Promise<void> => {
      await tab.evaluate(set, z.unknown(), { awaitPromise: true });
    };
    const setClock = async (ms: number): Promise<void> => {
      await tab.evaluate(call('setClock', String(ms)), z.unknown());
    };
    const save = (file: string, image: Buffer): void => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, image);
      process.stdout.write(`shot ${path.relative(REPO_ROOT, file)}\n`);
    };
    /** Saves what `set` puts on screen as `file`. */
    const shot = async (file: string, set: string): Promise<void> => {
      await run(set);
      save(
        file,
        await shotOf(
          tab,
          file.endsWith('.jpg')
            ? { format: 'jpeg', quality: 85 }
            : { format: 'png' },
        ),
      );
    };
    await script({
      shoot: async (file, ...staged) => shot(file, stage(...staged)),
      shootOutside: async (file, eye, lens, among = {}) =>
        shot(
          file,
          call(
            'setEye',
            source(eye),
            lens ? source(lens) : 'undefined',
            source(among),
          ),
        ),
      sheet: async (file, frames, columns, middle) => {
        const images: string[] = [];
        const { width, height } = viewport;
        const [wide, tall] = middle ?? [width, height];
        const clip = {
          x: (width - wide) / 2,
          y: (height - tall) / 2,
          width: wide,
          height: tall,
          scale: middle === undefined ? SHEET_SCALE : 1,
        };
        await inTurn(frames, async ({ staged, prompt, epochMs }) => {
          if (epochMs !== undefined) await setClock(epochMs);
          await run(stage(...staged));
          await run(call('setPill', source(prompt)));
          const image = await shotOf(tab, {
            format: 'webp',
            quality: 90,
            clip,
          });
          images.push(image.toString('base64'));
        });
        await run(call('setPill', 'null'));
        const whole = await tab.evaluate(tiled(images, columns), z.string(), {
          awaitPromise: true,
        });
        save(file, Buffer.from(whole, 'base64'));
      },
      prompt: async (prompt) => run(call('setMatches', source(prompt))),
      openInventory: async (held) => run(call('openInventory', source(held))),
      carry: async (carried) => {
        await run(call('carry', source(carried)));
        // The row fades on the page's clock, which a slow frame outlasts.
        await run(
          "for (const told of document.getAnimations()) if (told.animationName?.includes('row-told')) { told.pause(); told.currentTime = 500; }",
        );
      },
      asPhone: async () => phoned(tab.send),
      setClock,
    });
  };
  try {
    const up = flag('url');
    const server =
      up === undefined
        ? ({ serve: 'dev', site: 'vova' } as const)
        : ({ serve: 'url', origin: up } as const);
    await withPageServer(server, async (origin) => {
      const tab = await openTab(browser, report);
      await watchPageErrors(tab, report);
      await tab.send('Emulation.setDeviceMetricsOverride', {
        ...viewport,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await tab.send('Page.navigate', { url: `${origin}/cube?${PLAY_QUERY}` });
      await Promise.race([drive(tab), failed.promise]);
    });
  } finally {
    await browser.close();
  }
}
