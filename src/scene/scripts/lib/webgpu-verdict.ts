/**
 * Which installed Chromium can draw WebGPU here: the probe a candidate is put
 * to, the page it runs on, and the verdict remembered across runs.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { z } from 'zod';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** What the probe resolves to in a browser whose WebGPU survives a canvas. */
export const SURVIVED = 'ok';

/** How long the probe waits on the GPU before it calls the browser hung. */
const PROBE_TIMEOUT_MS = 30_000;
/** Frames presented, and how long the device then has to be lost. */
const PROBE_FRAMES = 10;
const PROBE_LINGER_MS = 1000;

/**
 * Presents one cleared frame to a WebGPU canvas and resolves to `SURVIVED`, or
 * to why not — a throw included, so it never rejects.A build can hand out an adapter and a device and still lose the
 * device the moment a canvas is configured and presented to, so nothing short
 * of a present tells a working build from a broken one.
 */
export const WEBGPU_PROBE = `Promise.race([
  (async () => {
    if (!navigator.gpu) return 'navigator.gpu is missing';
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return 'requestAdapter() gave no adapter';
    const device = await adapter.requestDevice();
    let lost;
    device.lost.then((info) => {
      lost = 'device lost (' + info.reason + '): ' + info.message;
    });
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const context = canvas.getContext('webgpu');
    context.configure({ device, format: navigator.gpu.getPreferredCanvasFormat() });
    for (let frame = 0; frame < ${PROBE_FRAMES} && !lost; frame++) {
      const encoder = device.createCommandEncoder();
      encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          loadOp: 'clear',
          clearValue: [0, 1, 0, 1],
          storeOp: 'store',
        }],
      }).end();
      device.queue.submit([encoder.finish()]);
      await device.queue.onSubmittedWorkDone();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    await new Promise((resolve) => setTimeout(resolve, ${PROBE_LINGER_MS}));
    return lost ?? ${JSON.stringify(SURVIVED)};
  })().catch((error) => String(error)),
  new Promise((resolve) => setTimeout(
    () => resolve('no answer from the GPU in ${PROBE_TIMEOUT_MS / 1000} s'),
    ${PROBE_TIMEOUT_MS},
  )),
])`;

/** A candidate that failed the probe, and what it said. */
export type Tried = {
  readonly binary: string;
  /** `Browser.getVersion`'s product, absent when the browser never answered. */
  readonly version?: string;
  readonly failure: string;
};

/** The error a run with no surviving candidate stops on. */
export function noneSurvived(tried: readonly Tried[]): string {
  const lines = tried.map(
    ({ binary, version, failure }) =>
      `  ${binary} (${version ?? 'version unknown'}): ${failure}`,
  );
  return [
    'No installed Chromium keeps a WebGPU device alive through a canvas present.',
    ...(lines.length === 0 ? ['  (no candidate found on disk)'] : lines),
    'Point PUPPETEER_EXECUTABLE_PATH at a build that works to use it directly.',
  ].join('\n');
}

/** What a verdict holds for: the same candidates, launched with the same flags. */
export function verdictKey(
  candidates: readonly string[],
  flags: readonly string[],
): string {
  return JSON.stringify({ candidates, flags });
}

const VERDICTS = path.join(REPO_ROOT, 'tmp', 'webgpu-chromium.json');
const Verdicts = z.record(z.string(), z.string());

function readVerdicts(): Record<string, string> {
  if (!fs.existsSync(VERDICTS)) return {};
  return Verdicts.parse(JSON.parse(fs.readFileSync(VERDICTS, 'utf8')));
}

/** The winner remembered for `key`, while it is still on disk. */
export function rememberedWinner(key: string): string | undefined {
  const winner = readVerdicts()[key];
  return winner !== undefined && fs.existsSync(winner) ? winner : undefined;
}

export function rememberWinner(key: string, winner: string): void {
  fs.mkdirSync(path.dirname(VERDICTS), { recursive: true });
  fs.writeFileSync(
    VERDICTS,
    `${JSON.stringify({ ...readVerdicts(), [key]: winner }, undefined, 2)}\n`,
  );
}

/**
 * An empty page on `http://localhost`, which the probe needs because
 * `navigator.gpu` exists only in a secure context, and `about:blank` is none.
 */
export async function serveBlank(): Promise<{
  origin: string;
  close: () => void;
}> {
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><body></body>');
  });
  await new Promise<void>((resolve) => {
    server.listen(0, resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    server.close();
    throw new Error('The OS gave no port to serve the WebGPU probe on.');
  }
  return {
    origin: `http://localhost:${address.port}/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
