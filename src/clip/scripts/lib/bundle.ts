import { build as esbuild } from 'esbuild';
import path from 'node:path';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

/** `entry`, a module's source, bundled from `src/` into one minified script a page can inline. */
export async function bundleEntry(entry: string): Promise<string> {
  const result = await esbuild({
    stdin: {
      contents: entry,
      resolveDir: REPO_ROOT,
      loader: 'ts',
      sourcefile: 'clip-entry.ts',
    },
    tsconfig: path.join(REPO_ROOT, 'tsconfig.json'),
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: true,
    logLevel: 'warning',
  });
  const [script] = result.outputFiles;
  if (script === undefined) throw new Error('esbuild produced no output');
  return script.text;
}

/** `</` inside an inline script would close its tag early. */
export const inline = (text: string): string =>
  text.replaceAll('</', String.raw`<\/`);
