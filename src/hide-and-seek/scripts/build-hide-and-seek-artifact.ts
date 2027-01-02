/**
 * Builds "Hide and seek", the site's own page of that name, as one file to
 * publish as an Artifact. **The published page plays as the code did at the
 * build**, so a change to the page or to how revenants hunt is built and
 * published again.
 *
 * Usage: pnpm artifact:hide-and-seek [<out dir>]  (default tmp/hide-and-seek)
 */
import path from 'node:path';

import { SERVERLESS, written } from '@/cube/scripts/lib/artifact';
import { asNext } from '@/cube/scripts/lib/as-next';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { bundleStyledEntry, inline } from '@/scene/scripts/lib/bundle';

const SOURCES = path.join(import.meta.dirname, 'artifact');
const OUT = path.resolve(REPO_ROOT, process.argv[2] ?? 'tmp/hide-and-seek');

const { script, style } = await bundleStyledEntry(
  `import ${JSON.stringify(path.join(SOURCES, 'page.tsx'))};`,
  {
    plugins: [asNext('Gabarito')],
    define: { ...SERVERLESS, 'process.env.NEXT_PUBLIC_SITE': '"vova"' },
  },
);
await written(SOURCES, `<script>${inline(script)}</script>`, style, OUT);
