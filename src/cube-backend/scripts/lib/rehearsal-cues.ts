/** When any rehearsal starts, where its frames go, and how it waits for what it is about. */
import path from 'node:path';
import { z } from 'zod';

import type { PlayerPage } from './rehearsal-page';

import { flag } from '@/kernel/scripts/lib/argv';
import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** When the world's clock starts in every rehearsal. */
export const FROM = Date.UTC(2026, 11, 23, 12);

/** How fast the world goes while a game is on in it: a frame takes a machine with no GPU so long. */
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

/** Whether `expression`, page source, is true on `page`. */
export const isSo = async (
  page: PlayerPage,
  expression: string,
): Promise<boolean> => page.evaluate(expression, z.boolean());
