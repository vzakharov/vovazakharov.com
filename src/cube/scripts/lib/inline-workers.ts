import type { Plugin } from 'esbuild';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { bundleEntry, type Packing } from '@/scene/scripts/lib/bundle';

/** How the game names a worker's file, which Next makes a script of its own of. */
const WORKER_URL = /new URL\('([\w-]+-worker\.ts)', import\.meta\.url\)/;

const NAMESPACE = 'worker';

/** What each worker starts with. */
const OPAQUE = path.join(import.meta.dirname, 'opaque-worker.ts');

/** Has a page that is one file start its workers from it: each bundled by `packing` and held as text. */
export const inlineWorkers = (packing: Packing): Plugin => ({
  name: 'inline-workers',
  setup(context) {
    context.onResolve({ filter: /^worker:/ }, ({ path: named }) => ({
      path: named.slice(NAMESPACE.length + 1),
      namespace: NAMESPACE,
    }));
    context.onLoad({ filter: /./, namespace: NAMESPACE }, async (at) => ({
      contents: await bundleEntry(
        [OPAQUE, at.path]
          .map((file) => `import ${JSON.stringify(file)};`)
          .join('\n'),
        packing,
      ),
      loader: 'text',
    }));
    context.onLoad({ filter: /\/src\/.*\.ts$/ }, async (at) => {
      const source = await readFile(at.path, 'utf8');
      const file = WORKER_URL.exec(source)?.[1];
      if (file === undefined) return null;
      const worker = path.join(path.dirname(at.path), file);
      // A page of no origin, as an Artifact is, is let start a script of its own
      // and no module.
      const started = source
        .replace(
          WORKER_URL,
          "URL.createObjectURL(new Blob([workerText], { type: 'text/javascript' }))",
        )
        .replace("type: 'module'", "type: 'classic'");
      return {
        contents: `import workerText from ${JSON.stringify(`${NAMESPACE}:${worker}`)};\n${started}`,
        loader: 'ts',
      };
    });
  },
});
