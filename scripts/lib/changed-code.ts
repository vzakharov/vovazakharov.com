/**
 * What of a branch's changes is a change of code, for the scripts that pick
 * what to run by it: `base` is the commit the branch is read against.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';

import { CODE, MAX_BUFFER, tree } from './test-reach.ts';

const DECLARATIONS = /\.d\.(?:[^./]+\.)?[cm]?ts$/;

/**
 * What of `text` runs: `file` compiled, its types and comments gone. An import
 * stays exactly when `parseModule` in `import-graph.ts` counts it as loading.
 */
const runnable = (file: string, text: string): string =>
  // The compiler throws on a declaration file, of which nothing runs.
  DECLARATIONS.test(file)
    ? ''
    : ts.transpileModule(text, {
        fileName: file,
        compilerOptions: {
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.ESNext,
          jsx: ts.JsxEmit.Preserve,
          removeComments: true,
          verbatimModuleSyntax: true,
        },
      }).outputText;

const manifestSchema = z.looseObject({ scripts: z.unknown() });

/** `package.json` less its `scripts`. */
function dependencies(text: string): string {
  const { scripts: _, ...rest } = manifestSchema.parse(JSON.parse(text));
  return JSON.stringify(rest);
}

export function changedSince(base: string) {
  /** The file as the branch found it, or nothing where it was not there. */
  function before(file: string): string | undefined {
    const { status, stdout } = spawnSync('git', ['show', `${base}:${file}`], {
      encoding: 'utf8',
      maxBuffer: MAX_BUFFER,
    });
    return status === 0 ? stdout : undefined;
  }
  return {
    /**
     * Whether `file`'s code is the same, its types, comments and layout set
     * aside. Never so for a file added or deleted, even one of types alone,
     * since that can change which file an import lands on.
     */
    sameCode: (file: string): boolean => {
      if (!CODE.test(file) || !tree.has(file)) return false;
      const old = before(file);
      return (
        old !== undefined &&
        runnable(file, old) === runnable(file, readFileSync(file, 'utf8'))
      );
    },
    /** Whether `package.json`, a changed file, differs in more than its `scripts`. */
    hasNewDependencies: (): boolean => {
      const old = before('package.json');
      return (
        old === undefined ||
        !tree.has('package.json') ||
        dependencies(old) !== dependencies(readFileSync('package.json', 'utf8'))
      );
    },
  };
}
