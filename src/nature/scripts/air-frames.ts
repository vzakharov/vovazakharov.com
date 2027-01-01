/**
 * Draws the air's tables in headless Chromium and writes what they show:
 * `pnpm shoot:air [--only <part of a file name>] [--out <dir>]`.
 *
 * Every frame of `lib/air-shots.ts` lands as a JPEG in the output directory;
 * the sky's raw radiance at the cube's eye and sun, and the milliseconds the
 * tables take on this machine's adapter, land in `tmp/air-probe.json`.
 */
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { z } from 'zod';

import { type Framed, FRAMES, GROUND, PROBE, TIMED } from './lib/air-shots';

import { flag } from '@/kernel/scripts/lib/argv';
import { poll } from '@/kernel/scripts/lib/poll';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { launch, openTab, WEBGPU_FLAGS } from '@/scene/scripts/lib/cdp';
import { watchPageErrors } from '@/scene/scripts/lib/page-errors';

const OUT = path.resolve(
  REPO_ROOT,
  flag('out') ?? 'docs/remove-before-merging/frames/air-tables',
);
const PROBE_FILE = path.resolve(REPO_ROOT, 'tmp/air-probe.json');
const READY_TIMEOUT_MS = 120_000;
const POLL_MS = 100;
const JPEG_QUALITY = 90;

<<<<<<< HEAD
const consoleCallSchema = z.object({
  type: z.string(),
  args: z.array(
    z.object({ value: z.unknown(), description: z.string().optional() }),
  ),
});

=======
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
/** The page as one document: `lib/air-page.ts` bundled into a module script. */
async function page(): Promise<string> {
  const bundle = await build({
    entryPoints: [path.resolve(import.meta.dirname, 'lib/air-page.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    tsconfig: path.resolve(REPO_ROOT, 'tsconfig.json'),
    logLevel: 'warning',
    plugins: [
      {
        // The shader barrel also exports a Node-side evaluator the page never calls.
        name: 'no-node-vm',
        setup: (bundler) => {
          bundler.onResolve({ filter: /^node:vm$/ }, () => ({
            path: 'vm',
            namespace: 'absent',
          }));
          bundler.onLoad({ filter: /.*/, namespace: 'absent' }, () => ({
            contents: 'export default {}',
          }));
        },
      },
    ],
  });
  const [script] = bundle.outputFiles;
  if (!script) throw new Error('esbuild produced no output');
  // `</script` inside the bundle would end the inline tag early.
  const inline = script.text.replaceAll('</script', String.raw`<\/script`);
  return `<!doctype html>
<html><head><meta charset="utf-8"></head>
<body><script type="module">${inline}</script></body></html>
`;
}

const html = await page();
// WebGPU wants a secure context, which `http://localhost` is and a file is not.
const server = http.createServer((_, response) => {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(html);
});
await new Promise<void>((listening) => {
  server.listen(0, '127.0.0.1', listening);
});
const { port } = z.object({ port: z.number() }).parse(server.address());

const only = flag('only');
const frames = FRAMES.filter(({ file }) => file.includes(only ?? ''));
const browser = await launch(WEBGPU_FLAGS);
try {
  const errors: string[] = [];
  const report = (message: string) => {
    errors.push(message);
<<<<<<< HEAD
  });
  tab.on('Runtime.consoleAPICalled', (params) => {
    const { type, args } = consoleCallSchema.parse(params);
    if (type !== 'error') return;
    errors.push(
      args
        .map(({ value, description }) =>
          typeof value === 'string'
            ? value
            : (description ?? JSON.stringify(value)),
        )
        .join(' '),
    );
  });
=======
  };
  const tab = await openTab(browser, report);
  await watchPageErrors(tab, report);
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  const healthy = () => {
    if (errors.length > 0) {
      throw new Error(`air page failed:\n${errors.join('\n')}`);
    }
  };
  await tab.send('Page.navigate', { url: `http://localhost:${String(port)}/` });
  await poll(
    async () => {
      healthy();
      return tab.evaluate('globalThis.ready === true', z.boolean());
    },
    {
      timeoutMs: READY_TIMEOUT_MS,
      everyMs: POLL_MS,
      missing: 'air page never got ready',
    },
  );
  const call = async <Parsed>(
    name: string,
    input: unknown,
    schema: z.ZodType<Parsed>,
  ): Promise<Parsed> => {
    const said = await tab.evaluate(
      `globalThis.${name}(${JSON.stringify(input)})`,
      schema,
      { awaitPromise: true },
    );
    healthy();
    return said;
  };

  await mkdir(OUT, { recursive: true });
  const shoot = async ([frame, ...rest]: readonly Framed[]): Promise<void> => {
    if (!frame) return;
    const { file, shot } = frame;
    const [width, height] = shot.size;
    await tab.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await call('shoot', shot, z.literal(true));
    const { data } = z.object({ data: z.string() }).parse(
      await tab.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: JPEG_QUALITY,
      }),
    );
    await writeFile(path.join(OUT, file), Buffer.from(data, 'base64'));
    process.stdout.write(`${file}\n`);
    await shoot(rest);
  };
  await shoot(frames);

  if (only === undefined) {
    const numbersSchema = z.array(z.number());
    const sky = await call('probe', PROBE, numbersSchema);
    const planet = await call('build', GROUND, z.number());
    const redraws = await call('cost', TIMED, numbersSchema);
    await mkdir(path.dirname(PROBE_FILE), { recursive: true });
    await writeFile(
      PROBE_FILE,
      JSON.stringify({ shot: PROBE, sky, planet, redraws }),
    );
    process.stdout.write(
      `planet's tables ${planet.toFixed(1)} ms; redraws ${redraws
        .map((taken) => taken.toFixed(1))
        .join(', ')} ms\n`,
    );
  }
} finally {
  await browser.close();
  server.close();
}
