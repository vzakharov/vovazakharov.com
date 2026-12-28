/**
 * Compiles every shader in the tree in a headless Chromium's WebGPU and prints
 * what the compiler says of each that fails:
 *
 *   pnpm check:shaders              # all of them
 *   pnpm check:shaders --floor 12   # one floor of the cube
 *
 * Every whole shader the cube builds is compiled as it is drawn with, and every
 * `.wgsl` module none of those holds is compiled on its own, over what it
 * imports. So each module is compiled at least once, a new one included, and
 * only the cube's leave names for a whole to supply. What goes unread is a
 * clash between two modules that a layer alone puts together.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';

import { assemble, type Wgsl } from '@/gpu/shared/shader';

import { DEEPEST_FLOOR } from '@/cube/entities/world';
import { outdoorSources, shaderOf } from '@/cube/pages/cube/index.node-safe';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, openTab, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import { serveBlank } from '@/scene/scripts/lib/webgpu-verdict';

/** What the page answers for one shader: its errors, each on a line. */
const Verdict = z.array(z.string());

/** A generated module's exports, which are its one piece. */
const Exports = z.record(
  z.string(),
  z.custom<Wgsl>(
    (piece) =>
      typeof piece === 'object' && piece !== null && 'listing' in piece,
  ),
);

/**
 * Page source compiling `code` on the device `window.device` holds, resolving
 * to its errors.
 */
const compiling = (code: string): string => `(async () => {
  window.device ??= navigator.gpu.requestAdapter().then((adapter) => adapter.requestDevice());
  const module = (await window.device).createShaderModule({ code: ${JSON.stringify(code)} });
  const { messages } = await module.getCompilationInfo();
  return messages
    .filter(({ type }) => type === 'error')
    .map(({ lineNum, linePos, message }) => lineNum + ':' + linePos + ' ' + message);
})()`;

/** `source`'s line `at`, with the two either side of it. */
function around(source: string, at: number): string {
  return source
    .split('\n')
    .map((line, index) => `${String(index + 1).padStart(5)}  ${line}`)
    .slice(Math.max(0, at - 3), at + 2)
    .join('\n');
}

const floorOf = (n: number) => ({
  name: `floor ${String(n)}`,
  source: shaderOf(n),
});

/** The shaders the cube builds whole. */
const wholes = () => [
  ...Array.from({ length: DEEPEST_FLOOR }, (_, index) => floorOf(index + 1)),
  ...outdoorSources().map(({ name, source }) => ({
    name: `outdoor ${name}`,
    source,
  })),
];

/** Every `.wgsl` module's piece, named by its path. */
async function modules(): Promise<Wgsl[]> {
  const files = fs.globSync('src/**/*.shader.generated.ts', { cwd: REPO_ROOT });
  const loaded = await Promise.all(
    files.map(async (file) =>
      Exports.parse({
        ...(await import(pathToFileURL(path.join(REPO_ROOT, file)).href)),
      }),
    ),
  );
  return loaded.flatMap((exported) => Object.values(exported));
}

async function everyShader() {
  const built = wholes();
  const alone = (await modules()).filter(
    ({ listing }) =>
      !built.some(({ source }) => source.includes(listing.trim())),
  );
  return [
    ...built,
    ...alone.map((piece) => ({ name: piece.id, source: assemble([piece]) })),
  ];
}

async function main(): Promise<void> {
  const only = flag('floor');
  const shaders =
    only === undefined ? await everyShader() : [floorOf(Number(only))];
  const page = await serveBlank();
  const browser = await launch(WEBGPU_FLAGS);
  try {
    const tab = await openTab(browser, (message) => {
      throw new Error(message);
    });
    const loaded = new Promise((resolve) => {
      tab.on('Page.loadEventFired', resolve);
    });
    await tab.send('Page.navigate', { url: page.origin });
    await loaded;
    const verdicts = await Promise.all(
      shaders.map(async ({ name, source }) => {
        const errors = await tab.evaluate(compiling(source), Verdict, {
          awaitPromise: true,
        });
        return { name, source, errors };
      }),
    );
    const failed = verdicts.filter(({ errors }) => errors.length > 0);
    for (const { name, source, errors } of failed) {
      process.stdout.write(`${name}\n`);
      for (const error of errors) {
        const line = Number(error.split(':')[0]);
        process.stdout.write(`  ${error}\n${around(source, line)}\n`);
      }
    }
    process.stdout.write(
      `${String(verdicts.length - failed.length)} of ${String(verdicts.length)} shaders compile\n`,
    );
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    page.close();
  }
}

await main();
