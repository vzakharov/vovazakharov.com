import fs from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';

import { bundleEntry, inline, type Packing } from './bundle';
import { launch, openTab } from './cdp';
import { watchPageErrors } from './page-errors';

import { poll } from '@/kernel/scripts/lib/poll';
import { withPrintOrigin } from '@/kernel/scripts/lib/print-origin';

/** How long the page gets to draw, and how often it is asked. */
const DRAW_TIMEOUT_MS = 60_000;
const POLL_MS = 250;

const page = (script: string): string =>
  `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><title>Drawing</title><script>${inline(script)}</script>\n`;

async function drawnAt<Drawn>(
  url: string,
  schema: z.ZodType<Drawn>,
): Promise<Drawn> {
  const errors: string[] = [];
  const report = (message: string) => {
    errors.push(message);
  };
  const browser = await launch();
  try {
    const tab = await openTab(browser, report);
    await watchPageErrors(tab, report);
    await tab.send('Page.navigate', { url });
    const drawn = await poll(
      async () => {
        if (errors.length > 0) throw new Error(errors.join('\n'));
        return tab.evaluate('globalThis.drawn ?? null', schema.nullable());
      },
      {
        timeoutMs: DRAW_TIMEOUT_MS,
        everyMs: POLL_MS,
        missing: 'The page drew nothing',
      },
    );
    if (errors.length > 0) throw new Error(errors.join('\n'));
    return drawn;
  } finally {
    await browser.close();
  }
}

/**
 * Runs `entry`, a module's source bundled with `packing`, in a page of headless
 * Chromium, and returns what it leaves in `globalThis.drawn`. The page is
 * written to `dir`, and whatever else is there it can load. Any error in it
 * rejects.
 */
export async function drawInPage<Drawn>(
  entry: string,
  dir: string,
  schema: z.ZodType<Drawn>,
  packing?: Packing,
): Promise<Drawn> {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    page(await bundleEntry(entry, packing)),
  );
  const drawn: Drawn[] = [];
  await withPrintOrigin({ serve: 'export', dir }, async (origin) => {
    drawn.push(await drawnAt(`${origin}/index.html`, schema));
  });
  const [first] = drawn;
  if (first === undefined) throw new Error('The page drew nothing');
  return first;
}

/** The bytes of the picture in a canvas's data URL. */
export const dataUrlBytes = (dataUrl: string): Buffer =>
  Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
