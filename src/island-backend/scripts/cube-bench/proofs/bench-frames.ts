/** Times frames of `/cube?play` on SwiftShader: same rooms, same poses, whatever commit this file is dropped in. */
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import { EYE_HEIGHT } from '@/cube/features/player';
import { PLAY_HOOK, PLAY_QUERY } from '@/cube/pages/cube/index.node-safe';

import { withPageServer } from '@/kernel/scripts/lib/page-server';
import { poll } from '@/kernel/scripts/lib/poll';
import { launch, openTab, shotOf, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';

const label = process.argv[2] ?? 'run';
const floors = (process.argv[3] ?? '3,8,14,20,27,32,40,52').split(',').map(Number);
const out = process.argv[4] ?? '/tmp/claude-0/s/453890837460/scratchpad/results';
const viewport = { width: 640, height: 400 };
const FRAMES = Number(process.argv[5] ?? 10);
const LONGEST_MS = 60_000;

/** Stamps the end of every submit on the GPU, and times the first depth pass of each encoder. */
const PROBE = `(() => {
  const ends = [];
  const passes = [];
  globalThis.__bench = { ends, passes };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (buffers) {
    submit.call(this, buffers);
    this.onSubmittedWorkDone().then(() => ends.push(performance.now()));
  };
})()`;

const hook = `window.${PLAY_HOOK}`;
const results: Record<string, unknown>[] = [];

const browser = await launch([...WEBGPU_FLAGS]);
try {
  await withPageServer({ serve: 'dev', site: 'vova' }, async (origin) => {
    const tab = await openTab(browser, (message) => {
      process.stderr.write(`page error: ${message}\n`);
    });
    await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
    await tab.send('Emulation.setDeviceMetricsOverride', {
      ...viewport,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await tab.send('Page.navigate', { url: `${origin}/cube?${PLAY_QUERY}` });
    await poll(async () => tab.evaluate(`typeof ${hook}?.ready === 'function'`, z.boolean()), {
      timeoutMs: 180_000,
      everyMs: 500,
      missing: 'no hook',
    });
    await tab.evaluate(`${hook}.ready()`, z.unknown(), { awaitPromise: true });
    for (const n of floors) {
      const middle = roomsAcross(n) / 2n;
      const pose = `{ n: ${n}, x: ${middle}n, y: ${middle}n, u: 0.3, v: 0.35, eyeAbove: ${EYE_HEIGHT}, scale: 1, yaw: 0.7, elevation: -0.1 }`;
      await tab.evaluate(`${hook}.setPose(${pose})`, z.unknown(), { awaitPromise: true });
      await sleep(1500);
      await tab.evaluate('void (__bench.ends.length = 0)', z.unknown());
      const from = Date.now();
      let count = 0;
      while (count < FRAMES + 1 && Date.now() - from < LONGEST_MS) {
        await sleep(200);
        count = await tab.evaluate('__bench.ends.length', z.number());
      }
      const ends = await tab.evaluate('__bench.ends', z.array(z.number()));
      const gaps = ends.slice(1).map((end, at) => end - ends[at]!).toSorted((a, b) => a - b);
      const mean = (ends.at(-1)! - ends[0]!) / (ends.length - 1);
      const median = gaps[Math.floor(gaps.length / 2)]!;
      const size = await tab.evaluate(
        "(() => { const c = document.querySelector('canvas'); return `${c.width}x${c.height}`; })()",
        z.string(),
      );
      const row = { label, n, theme: themeOf(n).name ?? '', size, frames: gaps.length, mean: Math.round(mean), median: Math.round(median) };
      results.push(row);
      process.stdout.write(`${JSON.stringify(row)}\n`);
      fs.mkdirSync(`${out}/${label}`, { recursive: true });
      fs.writeFileSync(`${out}/${label}/${String(n)}.png`, await shotOf(tab, { format: 'png' }));
    }
  });
} finally {
  await browser.close();
}
fs.writeFileSync(`${out}/${label}.json`, JSON.stringify(results, null, 1));
