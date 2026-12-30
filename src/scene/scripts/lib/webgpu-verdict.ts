/**
 * Which installed Chromium can show WebGPU here, and on which ANGLE backend:
 * the probe a candidate is put to, the page it runs on, and the verdict
 * remembered across runs.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { z } from 'zod';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

// test-reads: none -- a verdict kept under tmp/

/** What the probe resolves to when the device outlives its frames. */
export const SURVIVED = 'ok';

/** How long the probe, and then the screenshot of it, has before the browser counts as hung. */
export const PROBE_TIMEOUT_MS = 30_000;
/** Frames presented, and how long the device then has to be lost. */
const PROBE_FRAMES = 10;
const PROBE_LINGER_MS = 1000;

type Rgb = readonly [red: number, green: number, blue: number];

/** What the probe paints, far from any white, black or grey a blank page is. */
const PROBE_RGB: Rgb = [204, 51, 102];
/** How far a channel may stray, for a display's colour profile. */
const TOLERANCE = 32;

/**
 * Paints the whole viewport `PROBE_RGB` through a shader on a WebGPU canvas,
 * leaves it there, and resolves to `SURVIVED`, or to why not — a throw
 * included, so it never rejects. A build can hand out an adapter and a device
 * and still lose the device once a canvas is presented to, or keep it and
 * never show the canvas; `misshown` settles the second, on a screenshot.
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
    canvas.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%';
    document.body.append(canvas);
    const context = canvas.getContext('webgpu');
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format });
    const module = device.createShaderModule({ code: \`
      @vertex fn corner(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
        return vec4f(f32(i & 1) * 4 - 1, f32(i >> 1) * 4 - 1, 0, 1);
      }
      @fragment fn paint() -> @location(0) vec4f {
        return vec4f(vec3f(${PROBE_RGB.join(', ')}) / 255, 1);
      }\` });
    const pipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format }] },
    });
    for (let frame = 0; frame < ${PROBE_FRAMES} && !lost; frame++) {
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
        }],
      });
      pass.setPipeline(pipeline);
      pass.draw(3);
      pass.end();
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

/** Page source for the RGB of the middle pixel of `png`, a base64 PNG. */
export const middlePixel = (png: string): string => `(async () => {
  const image = new Image();
  image.src = 'data:image/png;base64,${png}';
  await image.decode();
  const context = new OffscreenCanvas(1, 1).getContext('2d');
  context.drawImage(image, -(image.width >> 1), -(image.height >> 1));
  return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
})()`;

export const rgbSchema = z.tuple([z.number(), z.number(), z.number()]);

/** What is wrong with a screenshot of the probe whose pixel is `seen`, if anything. */
export function misshown(seen: Rgb): string | undefined {
  const isShown = PROBE_RGB.every(
    (channel, at) => Math.abs(channel - (seen[at] ?? 0)) <= TOLERANCE,
  );
  return isShown
    ? undefined
    : `a WebGPU canvas painted rgb(${PROBE_RGB.join(', ')}) ` +
        `is rgb(${seen.join(', ')}) in a screenshot`;
}

/**
 * The ANGLE switches a candidate is tried with, in this order. Neither works
 * everywhere: on some machines Chrome 158 loses the device under `swiftshader`,
 * while in a cloud container Chrome 159 leaves the canvas blank under `vulkan`.
 */
const ANGLES = ['--use-angle=vulkan', '--use-angle=swiftshader'] as const;

/** One browser on one ANGLE backend. */
const attemptSchema = z
  .object({ binary: z.string(), angle: z.enum(ANGLES) })
  .readonly();
export type Attempt = z.infer<typeof attemptSchema>;

/** Every backend of a browser before the next browser. */
export function attemptsOf(binaries: readonly string[]): Attempt[] {
  return binaries.flatMap((binary) =>
    ANGLES.map((angle) => ({ binary, angle })),
  );
}

/** An attempt, as far as its browser got to say which it is. */
export type Candidate = Attempt & {
  /** `Browser.getVersion`'s product, absent when the browser never answered. */
  readonly version?: string;
};

/** A candidate that failed the probe, and what it said. */
export type Tried = Candidate & { readonly failure: string };

function named({ binary, version, angle }: Candidate): string {
  return `${binary} (${version ?? 'version unknown'}, ${angle})`;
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
    'No installed Chromium shows a WebGPU canvas in a screenshot.',
    ...(lines.length === 0 ? ['  (no candidate found on disk)'] : lines),
    ...(given === undefined
      ? ['Point PUPPETEER_EXECUTABLE_PATH at a build that works to use it.']
      : []),
  ].join('\n');
}

/**
 * The line a run prints when the browser `PUPPETEER_EXECUTABLE_PATH` gives
 * failed the probe on every backend and `winner` is drawn with instead;
 * `undefined` when the given one won or none was given.
 */
export function passedOver(
  given: string | undefined,
  tried: readonly Tried[],
  winner: Candidate,
): string | undefined {
  const failed = tried.filter(({ binary }) => binary === given);
  if (failed.length === 0 || winner.binary === given) return undefined;
  const failures = failed.map(({ angle, failure }) => `${angle}: ${failure}`);
  return (
    `PUPPETEER_EXECUTABLE_PATH=${String(given)} cannot show WebGPU ` +
    `(${failures.join('; ')}); using ${named(winner)} instead.`
  );
}

/** What a verdict holds for: the same candidates, launched with the same flags. */
export function verdictKey(
  candidates: readonly string[],
  flags: readonly string[],
): string {
  return JSON.stringify({ candidates, flags });
}

const VERDICTS = path.join(REPO_ROOT, 'tmp', 'webgpu-shown.json');
const verdictSchema = z.object({
  winner: attemptSchema,
  /** The winner's, at which alone the verdict holds. */
  version: z.string(),
  /** `passedOver`'s line, repeated on every launch the verdict serves. */
  notice: z.string().optional(),
});
type Verdict = z.infer<typeof verdictSchema>;
const verdictsSchema = z.record(z.string(), verdictSchema);

function readVerdicts(): Record<string, Verdict> {
  if (!fs.existsSync(VERDICTS)) return {};
  return verdictsSchema.parse(JSON.parse(fs.readFileSync(VERDICTS, 'utf8')));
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
 * An empty page on `http://localhost`, for a script that needs `navigator.gpu`:
 * it exists only in a secure context, and `about:blank` is none.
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
    throw new Error('The OS gave no port to serve the blank page on.');
  }
  return {
    origin: `http://localhost:${address.port}/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
