/**
 * Builds "Hide and seek", a page to publish as an Artifact: a floor of the
 * game seen from above, where one walks about hunted by the server's own
 * beings, bundled as they are at the build, so **a change to how avengers
 * hunt leaves the published page playing the old way until it is built and
 * published again**.
 *
 * Usage: pnpm artifact:hide-and-seek [<out dir>]  (default tmp/hide-and-seek)
 */
import path from 'node:path';

import { bundled, written } from './lib/artifact';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const SOURCES = path.resolve(
  REPO_ROOT,
  'src/cube-backend/scripts/hide-and-seek',
);
const OUT = path.resolve(REPO_ROOT, process.argv[2] ?? 'tmp/hide-and-seek');

const page = await bundled(path.join(SOURCES, 'page.ts'));
await written(SOURCES, `<script>${page}</script>`, OUT);
