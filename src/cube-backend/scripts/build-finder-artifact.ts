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
import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const SOURCES = path.resolve(REPO_ROOT, 'src/cube-backend/scripts/finder');
const OUT = path.resolve(REPO_ROOT, process.argv[2] ?? 'tmp/finder');

/** Where the page has its code go. */
const SLOT = '<!-- scripts -->';

/** The bundle of `entry`, one of `SOURCES`, as text a script tag can hold. */
async function bundled(entry: string): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [path.join(SOURCES, entry)],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: true,
    tsconfig: path.resolve(REPO_ROOT, 'tsconfig.json'),
    // The game's address of its server, which the page never calls.
    define: { 'process.env.NEXT_PUBLIC_CUBE_BACKEND': 'undefined' },
    logLevel: 'warning',
  });
  const [script] = outputFiles;
  if (!script) throw new Error(`esbuild produced nothing of ${entry}`);
  // `</script` inside the bundle would end its tag early.
  return script.text.replaceAll('</script', String.raw`<\/script`);
}

const [template, search, page] = await Promise.all([
  readFile(path.join(SOURCES, 'index.html'), 'utf8'),
  bundled('worker.ts'),
  bundled('page.ts'),
]);
const [before, after, ...more] = template.split(SLOT);
if (before === undefined || after === undefined || more.length > 0) {
  throw new Error(`index.html has to hold ${SLOT} once`);
}
// Of a type no browser runs: the page starts its worker from this text.
const html = `${before}<script id="search" type="text/plain">${search}</script>
<script>${page}</script>${after}`;

await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'index.html'), html);
await copyFile(path.join(SOURCES, 'fire.jpg'), path.join(OUT, 'fire.jpg'));
process.stdout.write(
  `wrote ${OUT}: index.html (${Math.round(html.length / 1024)} KB), fire.jpg\n`,
);
