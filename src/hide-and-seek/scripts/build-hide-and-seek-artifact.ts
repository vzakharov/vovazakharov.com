/**
 * Builds "Hide and seek", the site's own page of that name, as one file to
 * publish as an Artifact. **The published page plays as the code did at the
 * build**, so a change to the page or to how revenants hunt is built and
 * published again.
 *
 * Usage: pnpm artifact:hide-and-seek [<out dir>]  (default tmp/hide-and-seek)
 */
import type { Plugin } from 'esbuild';
import path from 'node:path';
import { compileAsync } from 'sass';

import { pick } from '@/kernel/shared/lib/collections';

import { SERVERLESS, written } from '@/cube-backend/scripts/lib/artifact';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { bundleStyledEntry, inline } from '@/scene/scripts/lib/bundle';

const SOURCES = path.join(import.meta.dirname, 'artifact');
const OUT = path.resolve(REPO_ROOT, process.argv[2] ?? 'tmp/hide-and-seek');

/** What stands in for the font Next hands a page, which `index.html` links. */
const NO_FONT = "export const Gabarito = () => ({ className: '' });";

/** Reads what the page imports as Next does. */
const asNext: Plugin = {
  name: 'as-next',
  setup(context) {
    const namespace = 'stands-in';
    context.onResolve({ filter: /^next\/font\/google$/ }, (at) => ({
      ...pick(at, 'path'),
      namespace,
    }));
    context.onLoad({ filter: /./, namespace }, () => ({ contents: NO_FONT }));
    context.onLoad({ filter: /\.module\.scss$/ }, async (at) => ({
      contents: (await compileAsync(at.path)).css,
      loader: 'local-css',
    }));
  },
};

const { script, style } = await bundleStyledEntry(
  `import ${JSON.stringify(path.join(SOURCES, 'page.tsx'))};`,
  {
    plugins: [asNext],
    define: { ...SERVERLESS, 'process.env.NEXT_PUBLIC_SITE': '"vova"' },
  },
);
await written(SOURCES, `<script>${inline(script)}</script>`, style, OUT);
