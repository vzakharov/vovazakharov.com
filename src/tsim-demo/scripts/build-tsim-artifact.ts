/**
 * Packs the game's page, the one the site serves at `/tsim-demo`, into one HTML
 * file to publish as an Artifact. The page, its rules, styles, title and
 * description come from the source the site builds; only what Next would do is
 * done here: the fonts, the CSS modules and the mounting.
 *
 * Usage: pnpm artifact:tsim [<out.html>]  (default tmp/tsim-artifact/index.html)
 */
import type { Plugin } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as sass from 'sass';
import { z } from 'zod';

import { SITE_CONFIG } from '@/kernel/shared/config';

import { tsimDemoMetadata } from '@/tsim-demo/pages/tsim-demo/index.server-only';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { bundleStyledEntry, inline } from '@/scene/scripts/lib/bundle';

const OUT = path.resolve(
  REPO_ROOT,
  process.argv[2] ?? 'tmp/tsim-artifact/index.html',
);

const { title, description } = z
  .object({ title: z.string(), description: z.string() })
  .parse(tsimDemoMetadata);

/** An attribute's or an element's text. */
const escaped = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;');

const sassModules: Plugin = {
  name: 'sass-modules',
  setup(context) {
    context.onLoad({ filter: /\.module\.scss$/ }, (args) => ({
      contents: sass.compile(args.path).css,
      loader: 'local-css',
      resolveDir: path.dirname(args.path),
    }));
  },
};

// The artifact holds none of the rest of the site, so the page's links into it
// are sent to the live one once the page has drawn them.
const ENTRY = `
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { TsimDemoPage } from '@/tsim-demo/pages/tsim-demo';
const host = document.getElementById('game');
if (!host) throw new Error('no #game host');
flushSync(() => createRoot(host).render(createElement(TsimDemoPage)));
for (const link of host.querySelectorAll('a[href^="/"]'))
  link.href = new URL(link.getAttribute('href'), ${JSON.stringify(SITE_CONFIG.url)}).href;
`;

const { script, style } = await bundleStyledEntry(ENTRY, {
  alias: {
    'next/font/google': path.join(
      REPO_ROOT,
      'src/tsim-demo/scripts/lib/google-fonts.ts',
    ),
  },
  plugins: [sassModules],
});

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaped(title)}</title>
<meta name="claude:search" content="${escaped(description)}">
<style>${style}</style>
</head>
<body>
<div id="game"></div>
<script>${inline(script)}</script>
</body>
</html>
`;

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, html);
process.stdout.write(`wrote ${OUT} (${Math.round(html.length / 1024)} KB)\n`);
