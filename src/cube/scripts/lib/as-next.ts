import type { Plugin } from 'esbuild';
import { compileAsync } from 'sass';

import { pick } from '@/kernel/shared/lib/collections';

/**
 * Reads what a page of the site imports as Next does, for esbuild to bundle it:
 * its stylesheets, and `fonts` of Google's, which come to no class of their
 * own, the page's `index.html` linking them.
 */
export const asNext = (...fonts: readonly string[]): Plugin => ({
  name: 'as-next',
  setup(context) {
    const namespace = 'stands-in';
    const contents = fonts
      .map((font) => `export const ${font} = () => ({ className: '' });`)
      .join('\n');
    context.onResolve({ filter: /^next\/font\/google$/ }, (at) => ({
      ...pick(at, 'path'),
      namespace,
    }));
    context.onLoad({ filter: /./, namespace }, () => ({ contents }));
    context.onLoad({ filter: /\.module\.scss$/ }, async (at) => ({
      contents: (await compileAsync(at.path)).css,
      loader: 'local-css',
    }));
  },
});
