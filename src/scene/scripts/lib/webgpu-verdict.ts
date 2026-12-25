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
 * The ANGLE backends a browser is tried on, in turn, for no one of them shows
 * a WebGPU canvas in every build: some Chrome 158s find no shared image to
 * present into with ANGLE on SwiftShader's GL, and lose the device at the
 * first shader; some Chrome 159s on its Vulkan present every frame and leave
 * the canvas blank.
 */
export const ANGLES = ['vulkan', 'swiftshader'] as const;

/**
 * Presents green frames to a WebGPU canvas over the page's corner and resolves
 * to `SURVIVED`, or to why not — a throw included, so it never rejects. A build
 * can hand out an adapter and a device and still lose the device the moment a
 * canvas is configured and presented to, so nothing short of a present tells a
 * working build from a broken one; whether the frames came out is
 * `shownIn`'s to tell.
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
    canvas.style = 'position: fixed; inset: 0 auto auto 0';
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

/** The corner of the page `shownIn` is asked about, in pixels, all of it canvas. */
export const PROBED_CORNER = { x: 0, y: 0, width: 16, height: 16, scale: 1 };

/**
 * Page source resolving to `SURVIVED` where `png`, a screenshot of
 * `PROBED_CORNER`, is as green as `WEBGPU_PROBE` cleared it, or to what it is
 * instead.
 */
export const shownIn = (png: Buffer): string => `(async () => {
  const image = new Image();
  image.src = 'data:image/png;base64,${png.toString('base64')}';
  await image.decode();
  const context = document.createElement('canvas').getContext('2d');
  context.drawImage(image, 0, 0);
  const [red, green, blue] = context.getImageData(8, 8, 1, 1).data;
  return green > 200 && red < 60 && blue < 60
    ? ${JSON.stringify(SURVIVED)}
    : 'the canvas shows rgb(' + [red, green, blue] + ') for green';
})()`;

const Launched = z.object({ binary: z.string(), angle: z.enum(ANGLES) });
/** A browser, and the ANGLE backend it is started on. */
export type Launched = z.infer<typeof Launched>;

/** A candidate, as far as it got to say which it is. */
export type Candidate = Launched & {
  /** `Browser.getVersion`'s product, absent when the browser never answered. */
  readonly version?: string;
};

/** A candidate that failed the probe, and what it said. */
export type Tried = Candidate & { readonly failure: string };

/** Every browser of `binaries` on every backend, a browser's own together. */
export const launchesOf = (binaries: readonly string[]): Launched[] =>
  binaries.flatMap((binary) => ANGLES.map((angle) => ({ binary, angle })));

function named({ binary, angle, version }: Candidate): string {
  return `${binary} (${version ?? 'version unknown'}, ANGLE on ${angle})`;
}

/**
 * The error a run with no surviving candidate stops on. It names
 * `PUPPETEER_EXECUTABLE_PATH` as the way out only when `given` is unset: a set
 * one was tried first and is among the failures.
 */
export function noneSurvived(
  tried: readonly Tried[],
  given: string | undefined,
): string {
  const lines = tried.map((one) => `  ${named(one)}: ${one.failure}`);
  return [
    'No installed Chromium shows what is presented to a WebGPU canvas.',
    ...(lines.length === 0 ? ['  (no candidate found on disk)'] : lines),
    ...(given === undefined
      ? ['Point PUPPETEER_EXECUTABLE_PATH at a build that works to use it.']
      : []),
  ].join('\n');
}

/**
 * The line a run prints when the browser `PUPPETEER_EXECUTABLE_PATH` gives
 * failed the probe and `winner` is drawn with instead; `undefined` when the
 * given one won or none was given.
 */
export function passedOver(
  given: string | undefined,
  tried: readonly Tried[],
  winner: Candidate,
): string | undefined {
  const failed = tried.find(({ binary }) => binary === given);
  if (failed === undefined || winner.binary === given) return undefined;
  return (
    `PUPPETEER_EXECUTABLE_PATH=${named(failed)} cannot draw WebGPU ` +
    `(${failed.failure}); using ${named(winner)} instead.`
  );
}

/** What a verdict holds for: the same candidates, launched with the same flags. */
export function verdictKey(
  candidates: readonly Launched[],
  flags: readonly string[],
): string {
  return JSON.stringify({ candidates, flags });
}

const VERDICTS = path.join(REPO_ROOT, 'tmp', 'webgpu-verdicts.json');
const Verdict = z.object({
  winner: Launched,
  /** `passedOver`'s line, repeated on every launch the verdict serves. */
  notice: z.string().optional(),
});
type Verdict = z.infer<typeof Verdict>;
const Verdicts = z.record(z.string(), Verdict);

function readVerdicts(): Record<string, Verdict> {
  if (!fs.existsSync(VERDICTS)) return {};
  return Verdicts.parse(JSON.parse(fs.readFileSync(VERDICTS, 'utf8')));
}

/** The verdict remembered for `key`, while its winner is still on disk. */
export function rememberedVerdict(key: string): Verdict | undefined {
  const verdict = readVerdicts()[key];
  return verdict !== undefined && fs.existsSync(verdict.winner.binary)
    ? verdict
    : undefined;
}

export function rememberVerdict(key: string, verdict: Verdict): void {
  fs.mkdirSync(path.dirname(VERDICTS), { recursive: true });
  fs.writeFileSync(
    VERDICTS,
    `${JSON.stringify({ ...readVerdicts(), [key]: verdict }, undefined, 2)}\n`,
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
