/**
 * Builds the "Bathroom fire finder", a page to publish as an Artifact: it
 * finds a room of the game where a match lies and a mannequin stands that, lit
 * now, runs through a portal to floor 13 and under a shower. The search runs in
 * the reader's browser on the server's own beings, bundled as they are at the
 * build, so **a change to how they run, to the finds or to the portals leaves
 * the published page promising runs the game no longer makes until it is built
 * and published again**.
 *
 * It writes `index.html`, which holds all its code, and the picture beside it.
 *
 * Usage: pnpm artifact:finder [<out dir>]  (default tmp/finder)
 */
import { copyFile } from 'node:fs/promises';
import path from 'node:path';

import { SERVERLESS, written } from '@/cube/scripts/lib/artifact';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import {
  bundleEntry,
  bundleStyledEntry,
  inline,
} from '@/scene/scripts/lib/bundle';

const SOURCES = path.resolve(REPO_ROOT, 'src/cube-backend/scripts/finder');
const OUT = path.resolve(REPO_ROOT, process.argv[2] ?? 'tmp/finder');

const sourceOf = (file: string): string =>
  `import ${JSON.stringify(path.join(SOURCES, file))};`;

const [search, page] = await Promise.all([
  bundleEntry(sourceOf('worker.ts'), { define: SERVERLESS }),
  bundleStyledEntry(sourceOf('page.ts'), { define: SERVERLESS }),
]);
// Of a type no browser runs: the page starts its worker from this text.
const scripts = `<script id="search" type="text/plain">${inline(search)}</script>
<script>${inline(page.script)}</script>`;

await written(SOURCES, scripts, page.style, OUT);
await copyFile(path.join(SOURCES, 'fire.jpg'), path.join(OUT, 'fire.jpg'));
