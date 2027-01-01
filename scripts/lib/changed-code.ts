/**
 * What of a branch's changes is a change of code, for the scripts that pick
 * what to run by it: `base` is the commit the branch is read against.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';

import { CODE, MAX_BUFFER, tree } from './test-reach.ts';

const printer = ts.createPrinter({ removeComments: true });

const bare = (file: string, text: string): string =>
  printer.printFile(
    ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false),
  );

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
    /** Whether `file`'s code is the same, its comments and layout set aside. */
    sameCode: (file: string): boolean => {
      if (!CODE.test(file) || !tree.has(file)) return false;
      const old = before(file);
      return (
        old !== undefined &&
        bare(file, old) === bare(file, readFileSync(file, 'utf8'))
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
