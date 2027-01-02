/**
 * Builds "The metro", the site's own page of that name, as one file to publish
 * as an Artifact. **The published page has the stations the code laid at the
 * build**, so a change to where the metro runs or to how a station looks is
 * built and published again.
 *
 * Usage: pnpm artifact:metro [<where the cube is>] [<out dir>]
 *   (default https://vovazakharov.com tmp/metro-page)
 */
import path from 'node:path';

import { SITE_CONFIG } from '@/kernel/shared/config';

import { SERVERLESS, written } from './lib/artifact';
import { asNext } from './lib/as-next';
import { inlineWorkers } from './lib/inline-workers';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { bundleStyledEntry, inline } from '@/scene/scripts/lib/bundle';

const SOURCES = path.join(import.meta.dirname, 'artifact');
const [origin = SITE_CONFIG.url, out = 'tmp/metro-page'] =
  process.argv.slice(2);

const define = {
  ...SERVERLESS,
  'process.env.NEXT_PUBLIC_SITE': '"vova"',
  'process.env.NEXT_PUBLIC_COMMIT': 'undefined',
  'process.env.NEXT_PUBLIC_CUBE_LEDGER': 'undefined',
};

const { script, style } = await bundleStyledEntry(
  `import { shownFrom } from ${JSON.stringify(path.join(SOURCES, 'page.tsx'))};
shownFrom(${JSON.stringify(origin)});`,
  { plugins: [asNext('Jost'), inlineWorkers({ define })], define },
);
await written(
  SOURCES,
  `<script>${inline(script)}</script>`,
  style,
  path.resolve(REPO_ROOT, out),
);
