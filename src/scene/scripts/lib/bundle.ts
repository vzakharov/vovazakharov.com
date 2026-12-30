import { build as esbuild, type BuildOptions, type OutputFile } from 'esbuild';
import path from 'node:path';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** What a page's own packing adds: stand-ins for modules, plugins, values known at the build, warnings that do not concern it. */
export type Packing = Pick<
  BuildOptions,
  'alias' | 'define' | 'plugins' | 'logOverride'
>;

async function bundled(entry: string, options?: BuildOptions) {
  const result = await esbuild({
    stdin: {
      contents: entry,
      resolveDir: REPO_ROOT,
      loader: 'ts',
      sourcefile: 'entry.ts',
    },
    tsconfig: path.join(REPO_ROOT, 'tsconfig.json'),
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: true,
    logLevel: 'warning',
    ...options,
  });
  return result.outputFiles ?? [];
}

function textOf(file: OutputFile | undefined): string {
  if (file === undefined) throw new Error('esbuild produced no output');
  return file.text;
}

/** `entry`, a module's source, bundled from `src/` into one minified script a page can inline. */
export async function bundleEntry(
  entry: string,
  options?: Packing,
): Promise<string> {
  const [script] = await bundled(entry, options);
  return textOf(script);
}

/**
 * As `bundleEntry`, for an entry that imports stylesheets: their rules come out
 * beside the script, for the page to inline too.
 */
export async function bundleStyledEntry(
  entry: string,
  options: Packing,
): Promise<{ script: string; style: string }> {
  // Never written: the name is what lets esbuild put the CSS in a file of its own.
  const files = await bundled(entry, { ...options, outfile: 'page.js' });
  const named = (extension: string) =>
    textOf(files.find((file) => file.path.endsWith(extension)));
  return { script: named('.js'), style: named('.css') };
}

/** `</` inside an inline script would close its tag early. */
export const inline = (text: string): string =>
  text.replaceAll('</', String.raw`<\/`);
