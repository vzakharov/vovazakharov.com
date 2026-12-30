#!/usr/bin/env tsx

import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { cp, readFile } from 'node:fs/promises';

const page = 'src/island/pages/island';
const flight = 'src/island/app/flight';
const dir = 'src/island-backend/scripts';
const outdir = `${dir}/out`;
await cp(`${flight}/public`, outdir, { recursive: true });
await build({
  entryPoints: [
    `${flight}/host.ts`,
    `${flight}/guest.ts`,
    `${page}/tiles/lib/tile-worker.ts`,
    `${page}/tiles/lib/climate-worker.ts`,
  ],
  bundle: true,
  entryNames: '[name]',
  format: 'esm',
  define: {
    'process.env.NEXT_PUBLIC_COMMIT': JSON.stringify(
      process.env['NEXT_PUBLIC_COMMIT'] ?? 'dev',
    ),
  },
  minify: true,
  outdir,
  // Next resolves these URL imports itself. Here both workers are sibling entries.
  plugins: [
    {
      name: 'island-workers',
      setup(builder) {
        builder.onLoad({ filter: /\/tile-pool\.ts$/ }, async ({ path }) => ({
          loader: 'ts',
          contents: (await readFile(path, 'utf8')).replaceAll(
            '-worker.ts',
            '-worker.js',
          ),
        }));
      },
    },
  ],
});
if (process.argv.includes('--build')) {
  const { status } = spawnSync('bash', [`${dir}/cube-bench/build.sh`], {
    stdio: 'inherit',
  });
  if (status !== 0) throw new Error('The cube to measure did not build');
} else {
  process.stdout.write(`Local host · http://127.0.0.1:8787/host\n`);
  const dev = spawnSync(
    'wrangler',
    [
      'dev',
      '--local',
      '--config',
      'backends/island/wrangler.jsonc',
      '--ip',
      '127.0.0.1',
      '--port',
      '8787',
      '--var',
      'LOCAL_DEMO:yes',
    ],
    { stdio: 'inherit' },
  );
  if (dev.error) throw dev.error;
  process.exitCode = dev.status ?? 1;
}
