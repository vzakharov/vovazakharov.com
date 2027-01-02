#!/usr/bin/env node

/**
 * The barrels' runtime axes, and what a page loads later, held across a whole
 * import chain rather than one import at a time, run from the repository root:
 *
 *   pnpm check:poison
 *
 * - **client** roots — every `'use client'` file under `src/` and the routers —
 *   may reach no module that imports `server-only`, nor an
 *   `index.no-browser.ts` barrel;
 * - **script** roots — the entries under `src/*\/scripts/` and `scripts/` (a
 *   file no other script imports, or a test) — may reach no `server-only`
 *   module, which throws outside a React server bundle. An entry `package.json`
 *   runs under `--conditions=react-server` is exempt, that condition resolving
 *   `server-only` to its empty module;
 * - **page** roots — the keys of `LATER` — may reach what it lists for them
 *   through an `import()` alone, which a single plain import anywhere down the
 *   chain would undo with nothing to show for it but a slower page.
 *
 * The walk is breadth-first, so each chain reported is a shortest one, and
 * chains are grouped by their last hop before the poison, the import to fix.
 * Type-only imports are erased and never followed. Reads everything under the
 * working directory, so a test runs it against a tree of its own. See
 * .claude/rules/masd.md.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import { TEST_FILE } from '../eslint/masd-graph.ts';
import {
  appFiles,
  parseModule,
  resolveImport,
  sourceFile,
  subdirectories,
  walk,
} from './lib/import-graph.ts';

const ROOT_KINDS = ['client', 'script', 'page'] as const;
type RootKind = (typeof ROOT_KINDS)[number];

/** What a page may load only once it is asked for, by the page's entry: directories, each ending in a slash. */
const LATER: Record<string, readonly string[]> = {
  'src/cube/pages/cube/index.ts': [
    'src/arcade/entities/game/',
    'src/arcade/features/picture/',
    'src/arcade/features/sound/',
    'src/arcade/widgets/machine/',
  ],
};

const imports = new Map<string, string[]>();

/** The source files `file`'s value imports load: with it alone where `atOnce`, or ever. */
function importsOf(file: string, atOnce = false): string[] {
  const key = `${String(atOnce)} ${file}`;
  const cached = imports.get(key);
  if (cached !== undefined) return cached;
  const loaded = new Set<string>();
  const { specifiers, later } = parseModule(file);
  for (const specifier of specifiers) {
    if (atOnce && later.includes(specifier)) continue;
    const resolved = resolveImport(file, specifier);
    const imported = resolved === undefined ? undefined : sourceFile(resolved);
    if (imported !== undefined && imported !== file) loaded.add(imported);
  }
  const result = [...loaded];
  imports.set(key, result);
  return result;
}

const serverOnly = (file: string): boolean =>
  parseModule(file).specifiers.includes('server-only');

const POISONED: Record<RootKind, (file: string, root: string) => boolean> = {
  client: (file) =>
    serverOnly(file) || path.basename(file) === 'index.no-browser.ts',
  script: serverOnly,
  page: (file, root) =>
    LATER[root]?.some((directory) => file.startsWith(directory)) ?? false,
};

/** Root → … → the first poisoned file it reaches, by a shortest chain. */
function poisonChain(root: string, kind: RootKind): string[] | undefined {
  const parent = new Map<string, string>([[root, root]]);
  // Appending while iterating is what makes this breadth-first.
  const queue = [root];
  for (const current of queue) {
    if (current !== root && POISONED[kind](current, root)) {
      const chain = [current];
      for (let at = current; at !== root; ) {
        at = parent.get(at) ?? root;
        chain.unshift(at);
      }
      return chain;
    }
    for (const imported of importsOf(current, kind === 'page')) {
      if (parent.has(imported)) continue;
      parent.set(imported, current);
      queue.push(imported);
    }
  }
  return undefined;
}

const packageJsonSchema = z.object({
  scripts: z.record(z.string(), z.string()),
});

/**
 * The entries `package.json` runs under the `react-server` condition, with
 * `scripts/site-task.sh`'s `{site}` read as any app.
 */
function reactServerEntries(): Set<string> {
  const { scripts } = packageJsonSchema.parse(
    JSON.parse(readFileSync('package.json', 'utf8')),
  );
  const apps = subdirectories('src');
  return new Set(
    Object.values(scripts).flatMap((command) =>
      [...command.matchAll(/--conditions[ =]react-server\s+(\S+\.ts)\b/g)]
        .map(([, entry = '']) => entry)
        .flatMap((entry) => apps.map((app) => entry.replaceAll('{site}', app))),
    ),
  );
}

function scriptRoots(): string[] {
  const files = [
    ...walk('scripts'),
    ...subdirectories('src').flatMap((app) =>
      subdirectories(path.join('src', app)).includes('scripts')
        ? walk(path.join('src', app, 'scripts'))
        : [],
    ),
  ];
  const imported = new Set(files.flatMap((file) => importsOf(file)));
  const exempt = reactServerEntries();
  return files.filter(
    (file) =>
      (TEST_FILE.test(file) || !imported.has(file)) && !exempt.has(file),
  );
}

function clientRoots(): string[] {
  return appFiles().filter((file) =>
    parseModule(file).directives.includes('use client'),
  );
}

/** The entries and directories `LATER` names that are not there: renamed, they would be held to nothing. */
const gone = (): string[] =>
  Object.entries(LATER)
    .flatMap(([entry, directories]) => [entry, ...directories])
    .filter((named) => !existsSync(named))
    .map((named) => `poison: LATER names ${named}, which is not there`);

function check(): string[] {
  // Sorted, so the chain a group reports among equals is the same every run.
  const roots: Record<RootKind, string[]> = {
    client: clientRoots().toSorted(),
    script: scriptRoots().toSorted(),
    page: Object.keys(LATER).filter((entry) => existsSync(entry)),
  };
  // Per kind and last hop: the shortest chain through it, and how many roots
  // reach poison through it.
  const byCulprit = new Map<string, { chain: string[]; count: number }>();
  for (const kind of ROOT_KINDS) {
    for (const root of roots[kind]) {
      const chain = poisonChain(root, kind);
      if (chain === undefined) continue;
      const key = `${kind} ${chain.at(-2) ?? root}`;
      const seen = byCulprit.get(key);
      if (seen === undefined) {
        byCulprit.set(key, { chain, count: 1 });
        continue;
      }
      seen.count++;
      if (chain.length < seen.chain.length) seen.chain = chain;
    }
  }
  const reached = [...byCulprit].map(([key, { chain, count }]) => {
    const kind = key.slice(0, key.indexOf(' '));
    const more = count > 1 ? ` (+${count - 1} more ${kind} roots)` : '';
    return `poison: ${kind} root ${chain.join(' → ')}${more}`;
  });
  return [...gone(), ...reached];
}

const problems = check();
for (const problem of problems) process.stderr.write(`${problem}\n`);
if (problems.length > 0) process.exitCode = 1;
