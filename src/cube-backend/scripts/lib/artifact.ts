/** What every page of the beings built to be published as an Artifact is put together with. */
import { build, type BuildOptions } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** Where a page has its code go, and its styles. */
const SLOTS = {
  scripts: '<!-- scripts -->',
  styles: '<!-- styles -->',
} as const;

/** What an entry comes to: its code, as text a script tag can hold, and the styles it imports. */
type Bundle = { script: string; styles: string };

/** `page` holding `text` in place of `slot`. */
function filled(page: string, slot: string, text: string): string {
  const [before, after, ...more] = page.split(slot);
  if (before === undefined || after === undefined || more.length > 0) {
    throw new Error(`index.html has to hold ${slot} once`);
  }
  return `${before}${text}${after}`;
}

/** The bundle of `entry`, with the `plugins` and what else is `defined` that it needs. */
export async function bundled(
  entry: string,
  { plugins = [], define }: Pick<BuildOptions, 'plugins' | 'define'> = {},
): Promise<Bundle> {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    // Nothing is written there, but styles have to have somewhere to go.
    outdir: 'out',
    format: 'iife',
    target: 'es2022',
    minify: true,
    tsconfig: path.resolve(REPO_ROOT, 'tsconfig.json'),
    // The game's address of its server, which no such page calls.
    define: { 'process.env.NEXT_PUBLIC_CUBE_BACKEND': 'undefined', ...define },
    plugins,
    logLevel: 'warning',
  });
  const made = (extension: string): string =>
    outputFiles.find((file) => file.path.endsWith(extension))?.text ?? '';
  return {
    // `</script` inside the bundle would end its tag early.
    script: made('.js').replaceAll('</script', String.raw`<\/script`),
    styles: made('.css'),
  };
}

/** Writes `out`/index.html: the one in `sources`, holding `scripts` and `styles` where it says. */
export async function written(
  sources: string,
  scripts: string,
  styles: string,
  out: string,
): Promise<void> {
  const template = await readFile(path.join(sources, 'index.html'), 'utf8');
  const styled = filled(template, SLOTS.styles, `<style>\n${styles}</style>`);
  const html = filled(styled, SLOTS.scripts, scripts);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'index.html'), html);
  process.stdout.write(
    `wrote ${out}: index.html (${Math.round(html.length / 1024)} KB)\n`,
  );
}
