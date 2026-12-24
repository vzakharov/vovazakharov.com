/**
 * Builds "Hide and seek", the site's own page of that name, as one file to
 * publish as an Artifact. **The published page plays as the code did at the
 * build**, so a change to the page or to how avengers hunt is built and
 * published again.
 *
 * Usage: pnpm artifact:hide-and-seek [<out dir>]  (default tmp/hide-and-seek)
 */
import type { Plugin } from 'esbuild';
import path from 'node:path';
import { compileAsync } from 'sass';

import { pick } from '@/kernel/shared/lib/collections';

import { bundled, written } from '@/cube-backend/scripts/lib/artifact';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const SOURCES = path.join(import.meta.dirname, 'artifact');
const OUT = path.resolve(REPO_ROOT, process.argv[2] ?? 'tmp/hide-and-seek');

/** What Next hands a page and esbuild does not: its font, which `index.html` links, and nothing in place of `server-only`. */
const STANDS_IN: Readonly<Record<string, string>> = {
  'next/font/google': "export const Gabarito = () => ({ className: '' });",
  'server-only': '',
};

/** Reads what the page imports as Next does. */
const asNext: Plugin = {
  name: 'as-next',
  setup(context) {
    const namespace = 'stands-in';
    context.onResolve(
      { filter: /^(next\/font\/google|server-only)$/ },
      (at) => ({ ...pick(at, 'path'), namespace }),
    );
    context.onLoad({ filter: /./, namespace }, (at) => ({
      contents: STANDS_IN[at.path] ?? '',
    }));
    context.onLoad({ filter: /\.module\.scss$/ }, async (at) => ({
      contents: (await compileAsync(at.path)).css,
      loader: 'local-css',
    }));
  },
};

const { script, styles } = await bundled(path.join(SOURCES, 'page.tsx'), {
  plugins: [asNext],
  define: { 'process.env.NEXT_PUBLIC_SITE': '"vova"' },
});
await written(SOURCES, `<script>${script}</script>`, styles, OUT);
