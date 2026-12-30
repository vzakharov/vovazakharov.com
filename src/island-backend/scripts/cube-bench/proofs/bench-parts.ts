/**
 * Times the scene pass of `/cube?play` on SwiftShader by the GPU's own stamps,
 * for each variant of the shaders in a JSON file: edits made to the WGSL as the
 * page hands it to the GPU, so one dev server serves them all.
 */
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import { EYE_HEIGHT } from '@/cube/features/player';
import { PLAY_HOOK, PLAY_QUERY } from '@/cube/pages/cube/index.node-safe';

import { withPageServer } from '@/kernel/scripts/lib/page-server';
import { poll } from '@/kernel/scripts/lib/poll';
import { launch, openTab, shotOf, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';

const [label = 'run', floorList = '3,20', variantsFile = '', frameCount = '6'] = process.argv.slice(2);
const floors = floorList.split(',').map(Number);
const out = '/tmp/claude-0/s/453890837460/scratchpad/results';
const FRAMES = Number(frameCount);
const LONGEST_MS = 90_000;
type Variant = { name: string; edits: [string, string][] };
const variants: Variant[] =
  variantsFile === '' ? [{ name: 'as-is', edits: [] }] : (JSON.parse(fs.readFileSync(variantsFile, 'utf8')) as Variant[]);

const probe = (edits: [string, string][]): string => `(() => {
  const edits = ${JSON.stringify(edits)};
  const bench = { ends: [], scene: [], applied: edits.map(() => 0), errors: [] };
  globalThis.__bench = bench;
  const create = GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (descriptor) {
    let { code } = descriptor;
    edits.forEach(([from, to], at) => {
      if (code.includes(from)) { bench.applied[at] += 1; code = code.replace(from, () => to); }
    });
    return create.call(this, { ...descriptor, code });
  };
  const request = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (descriptor) {
    const device = await request.call(this, descriptor);
    bench.device = device;
    bench.timed = device.features.has('timestamp-query');
    device.addEventListener('uncapturederror', ({ error }) => bench.errors.push(error.message.slice(0, 300)));
    return device;
  };
  const pending = new WeakMap();
  const begin = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (descriptor) {
    const isScene = bench.timed && descriptor.depthStencilAttachment && [...descriptor.colorAttachments].length === 3 && !pending.has(this);
    if (!isScene) return begin.call(this, descriptor);
    const querySet = bench.device.createQuerySet({ type: 'timestamp', count: 2 });
    pending.set(this, querySet);
    return begin.call(this, { ...descriptor, timestampWrites: { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } });
  };
  const reads = new WeakMap();
  const finish = GPUCommandEncoder.prototype.finish;
  GPUCommandEncoder.prototype.finish = function (...given) {
    const querySet = pending.get(this);
    let read = null;
    if (querySet) {
      const resolved = bench.device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      read = bench.device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      this.resolveQuerySet(querySet, 0, 2, resolved, 0);
      this.copyBufferToBuffer(resolved, 0, read, 0, 16);
    }
    const buffer = finish.apply(this, given);
    if (read) reads.set(buffer, read);
    return buffer;
  };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (buffers) {
    const list = [...buffers];
    submit.call(this, list);
    for (const buffer of list) {
      const read = reads.get(buffer);
      if (!read) continue;
      read.mapAsync(GPUMapMode.READ).then(() => {
        const [from, to] = new BigInt64Array(read.getMappedRange());
        bench.scene.push(Number(to - from) / 1e6);
        read.destroy();
      });
    }
    this.onSubmittedWorkDone().then(() => bench.ends.push(performance.now()));
  };
})()`;

const hook = `window.${PLAY_HOOK}`;
const mid = (values: number[]): number => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN;
const browser = await launch([...WEBGPU_FLAGS]);
try {
  await withPageServer({ serve: 'dev', site: 'vova' }, async (origin) => {
    for (const { name, edits } of variants) {
      const tab = await openTab(browser, (message) => {
        process.stderr.write(`page error: ${message}\n`);
      });
      await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: probe(edits) });
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 400, deviceScaleFactor: 1, mobile: false });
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
        await sleep(1000);
        await tab.evaluate('void (__bench.ends.length = 0, __bench.scene.length = 0)', z.unknown());
        const from = Date.now();
        let count = 0;
        while (count < FRAMES + 1 && Date.now() - from < LONGEST_MS) {
          await sleep(200);
          count = await tab.evaluate('__bench.ends.length', z.number());
        }
        const told = await tab.evaluate(
          '({ ends: __bench.ends, scene: __bench.scene, applied: __bench.applied, timed: __bench.timed, errors: __bench.errors })',
          z.object({ ends: z.array(z.number()), scene: z.array(z.number()), applied: z.array(z.number()), timed: z.boolean(), errors: z.array(z.string()) }),
        );
        const { ends, scene } = told;
        const frame = ((ends.at(-1) ?? 0) - (ends[0] ?? 0)) / Math.max(ends.length - 1, 1);
        process.stdout.write(
          `${JSON.stringify({ label, variant: name, n, frame: Math.round(frame), scene: Math.round(mid(scene)), spread: scene.map(Math.round), applied: told.applied, ...(told.errors.length > 0 ? { errors: told.errors.slice(0, 2) } : {}), timed: told.timed })}\n`,
        );
        fs.mkdirSync(`${out}/${label}-${name}`, { recursive: true });
        fs.writeFileSync(`${out}/${label}-${name}/${String(n)}.png`, await shotOf(tab, { format: 'png' }));
      }
      await browser.send('Target.disposeBrowserContext', { browserContextId: tab.contextId });
    }
  });
} finally {
  await browser.close();
}
