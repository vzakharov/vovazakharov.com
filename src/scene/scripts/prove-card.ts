#!/usr/bin/env tsx

/**
 * Checks that the rented browser (`RENTED_BROWSER`) is fit to be drawn with:
 * that WebGL and WebGPU both run on a card, that a WebGPU canvas shows in a
 * screenshot, and that its clock agrees with this machine's, from which a
 * rehearsal sets its page's.
 *
 *   RENTED_BROWSER=<file> tsx src/scene/scripts/prove-card.ts
 */

import { z } from 'zod';

import { launch, openTab, probe, type Tab, visit } from './lib/cdp';
import { timesInTurn } from './lib/in-turn';
import { isSoftware } from './lib/renderer';
import { serveBlank } from './lib/webgpu-verdict';

const CLOCKS_MS = 100;

const adapterSchema = z.object({ name: z.string(), isFallback: z.boolean() });

/** How far the page's clock is ahead of ours, by the quickest of a few answers. */
async function clockAhead(tab: Tab): Promise<number> {
  let best = { tookMs: Infinity, aheadMs: Number.NaN };
  await timesInTurn(7, async () => {
    const from = Date.now();
    const there = await tab.evaluate('Date.now()', z.number());
    const tookMs = Date.now() - from;
    if (tookMs < best.tookMs)
      best = { tookMs, aheadMs: there - from - tookMs / 2 };
  });
  process.stdout.write(
    `clock: ${best.aheadMs.toFixed(0)} ms ahead; a command takes ${String(best.tookMs)} ms\n`,
  );
  return best.aheadMs;
}

const browser = await launch();
const page = await serveBlank();
try {
  const failure = await probe(browser, page.origin);
  if (failure !== undefined) throw new Error(failure);
  const tab = await openTab(browser, (message) => {
    process.stderr.write(`${message}\n`);
  });
  await visit(tab, page.origin);
  const adapter = await tab.evaluate(
    `navigator.gpu.requestAdapter().then(({ info }) => ({
      name: [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' '),
      isFallback: info.isFallbackAdapter ?? false,
    }))`,
    adapterSchema,
    { awaitPromise: true },
  );
  process.stdout.write(`WebGPU adapter: ${adapter.name}\n`);
  const webgl = await tab.evaluate(
    `(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const about = gl?.getExtension('WEBGL_debug_renderer_info');
      return about ? gl.getParameter(about.UNMASKED_RENDERER_WEBGL) : 'none';
    })()`,
    z.string(),
  );
  process.stdout.write(`WebGL renderer: ${webgl}\n`);
  if (
    adapter.isFallback ||
    webgl === 'none' ||
    isSoftware(`${adapter.name} ${webgl}`)
  )
    throw new Error('The rented browser draws in software');
  if (Math.abs(await clockAhead(tab)) > CLOCKS_MS)
    throw new Error('The clocks of the two machines disagree');
} finally {
  page.close();
  await browser.close();
}
