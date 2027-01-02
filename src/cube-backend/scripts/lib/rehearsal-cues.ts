/** When any rehearsal starts, where its frames go, and how it waits for what it is about. */
import path from 'node:path';
import { z } from 'zod';

import { SLOW_FRAME_MS } from './rehearsal-clock';
import type { PlayerPage } from './rehearsal-page';
import type { Clocked } from './rehearsal-rig';

import { flag } from '@/kernel/scripts/lib/argv';
import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** When the world's clock starts in every rehearsal. */
export const FROM = Date.UTC(2026, 11, 23, 12);

/** How fast the world goes while a game is on in it, on a machine with no GPU. */
export const SLOWED = 0.15;

/** How long a scene is given to come to what it is about, on the machine's clock. */
const SCENE_MS = 600_000;

/** The directory for a rehearsal's frames: what `--out` says, from the repository's root, or else `name` in `tmp/cube/`. */
export const framesIn = (name: string): string =>
  path.resolve(REPO_ROOT, flag('out') ?? `tmp/cube/${name}`);

/** Resolves once `isSo`, or fails with `missing`. */
export const once = async (
  isSo: () => Promise<boolean>,
  missing: string,
): Promise<void> => {
  await poll(isSo, { timeoutMs: SCENE_MS, everyMs: 50, missing });
};

/** Resolves once a game on `page` has gone on by `ms` of the world's. */
export const playedFor = async (page: PlayerPage, ms: number): Promise<void> =>
  page.drawn(Math.ceil(ms / SLOW_FRAME_MS));

/**
 * Moves the world's clock, otherwise stopped, a step for each frame `page`
 * draws until `isSo`, or fails with `missing`: what falls due by that clock
 * comes no sooner on a slow machine.
 */
export const steppedTo = async (
  { hurry, worldNow }: Clocked,
  page: PlayerPage,
  isSo: () => Promise<boolean>,
  missing: string,
): Promise<void> =>
  once(async () => {
    if (await isSo()) return true;
    await hurry(worldNow() + SLOW_FRAME_MS, 0);
    await page.drawn(1);
    return false;
  }, missing);

/** Whether `expression`, page source, is true on `page`. */
export const isSo = async (
  page: PlayerPage,
  expression: string,
): Promise<boolean> => page.evaluate(expression, z.boolean());

/**
 * Stops whatever comes and goes by itself on `page` once `isUp`, page source,
 * holds: that goes by the machine's own clock, and a slow machine takes its
 * picture long after. Ask before it can have gone: what has is waited for
 * forever.
 */
export const keptUp = async (
  page: PlayerPage,
  isUp: string,
): Promise<unknown> =>
  page.evaluate(
    `new Promise((done) => {
      const look = () => {
        if (!(${isUp})) return requestAnimationFrame(look);
        for (const each of document.getAnimations()) {
          each.pause();
          each.currentTime = 700;
        }
        done();
      };
      look();
    })`,
    z.unknown(),
    { awaitPromise: true },
  );

/** Resolves once `page` has `line` somewhere on it. */
export const reads = async (page: PlayerPage, line: string): Promise<void> =>
  once(
    async () =>
      isSo(
        page,
        // A page only just opened has no body yet.
        `document.body?.innerText.includes(${JSON.stringify(line)}) ?? false`,
      ),
    `Nothing says “${line}”`,
  );
