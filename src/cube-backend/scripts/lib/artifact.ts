/** What every page of the beings built to be published as an Artifact is put together with. */
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** Where a page has its code go, and its `page.css`. */
const SLOTS = {
  scripts: '<!-- scripts -->',
  styles: '<link rel="stylesheet" href="page.css" />',
} as const;

/** `page` holding `text` in place of `slot`. */
function filled(page: string, slot: string, text: string): string {
  const [before, after, ...more] = page.split(slot);
  if (before === undefined || after === undefined || more.length > 0) {
    throw new Error(`index.html has to hold ${slot} once`);
  }
  return `${before}${text}${after}`;
}

/** The bundle of `entry` as text a script tag can hold. */
export async function bundled(entry: string): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: true,
    tsconfig: path.resolve(REPO_ROOT, 'tsconfig.json'),
    // The game's address of its server, which no such page calls.
    define: { 'process.env.NEXT_PUBLIC_CUBE_BACKEND': 'undefined' },
    logLevel: 'warning',
  });
  const [script] = outputFiles;
  if (!script) throw new Error(`esbuild produced nothing of ${entry}`);
  // `</script` inside the bundle would end its tag early.
  return script.text.replaceAll('</script', String.raw`<\/script`);
}

/** Writes `out`/index.html: the one in `sources`, holding `scripts` and the styles beside it where it says. */
export async function written(
  sources: string,
  scripts: string,
  out: string,
): Promise<void> {
  const [template, styles] = await Promise.all([
    readFile(path.join(sources, 'index.html'), 'utf8'),
    readFile(path.join(sources, 'page.css'), 'utf8'),
  ]);
  const styled = filled(template, SLOTS.styles, `<style>\n${styles}</style>`);
  const html = filled(styled, SLOTS.scripts, scripts);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'index.html'), html);
  process.stdout.write(
    `wrote ${out}: index.html (${Math.round(html.length / 1024)} KB)\n`,
  );
}
