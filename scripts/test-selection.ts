#!/usr/bin/env node

/**
 * Which of the given tests a branch can affect, for vet and `pnpm test` alike.
 * Reads the changed paths on stdin, one a line, and runs from the repository
 * root through `scripts/lib/test-files.sh`:
 *
 *   changed_files | node scripts/test-selection.ts --base <commit> <test>…
 *
 * A test is picked when
 *
 * - **it, or anything it imports, changed**, through any number of imports. A
 *   source file whose code is the same with its comments and layout set aside
 *   has not changed;
 * - **something it declares it reads changed** (`scripts/lib/test-reads.ts`),
 *   comments included, since it may read the text. A declared path is followed
 *   through its own imports, as a script the test spawns; a glob is not;
 * - **it can read files and does not say which**. It then always runs, so a
 *   forgotten declaration costs time rather than a missed break;
 * - **what every test stands on changed** — `GROUND` and the selection itself.
 *   `--ignore-ground` leaves this one out.
 *
 * The picked tests go to stdout, and why each was picked to stderr. A declared
 * path that matches nothing fails the run, or a rename would switch the
 * declaration off.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import ts from 'typescript';
import { z } from 'zod';

import {
  importCandidates,
  parseModule,
  resolveImport,
} from './lib/import-graph.ts';
import { globPattern, readsFiles, readsOf } from './lib/test-reads.ts';

/** A change to any of these can break any test, whatever it imports. */
const GROUND = [
  /^pnpm-lock\.yaml$/,
  /^\.npmrc$/,
  /^(?:sites\/[^/]+\/)?tsconfig[^/]*\.json$/,
  /^\.github\/workflows\/vet\.yml$/,
  /^\.github\/actions\/setup-toolchain\//,
  /^scripts\/(?:vet-test|test-changed|lib\/test-files)\.sh$/,
  /^src\/kernel\/scripts\/lib\/changed-files\.sh$/,
];

/** This file, whose imports count as the ground too. */
const SELECTION = 'scripts/test-selection.ts';

const CODE = /\.[cm]?[jt]sx?$/;

const {
  values: { base, 'ignore-ground': ignoreGround },
  positionals: tests,
} = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: 'string' },
    'ignore-ground': { type: 'boolean', default: false },
  },
});
if (base === undefined) throw new Error('--base names no commit to read');

const MAX_BUFFER = 256 * 1024 * 1024;

const tree = new Set(
  execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8', maxBuffer: MAX_BUFFER },
  )
    .split('\0')
    .filter((file) => file !== '' && existsSync(file)),
);

/** The file as the branch found it, or nothing where it was not there. */
function before(file: string): string | undefined {
  const { status, stdout } = spawnSync('git', ['show', `${base}:${file}`], {
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
  });
  return status === 0 ? stdout : undefined;
}

const printer = ts.createPrinter({ removeComments: true });

const bare = (file: string, text: string): string =>
  printer.printFile(
    ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false),
  );

function sameCode(file: string): boolean {
  if (!CODE.test(file) || !tree.has(file)) return false;
  const old = before(file);
  return (
    old !== undefined &&
    bare(file, old) === bare(file, readFileSync(file, 'utf8'))
  );
}

const changed = readFileSync(0, 'utf8').split('\n').filter(Boolean);
const changedCode = new Set(changed.filter((file) => !sameCode(file)));

type Edges = {
  /** Every path that would answer one of the file's imports, there or not. */
  answers: string[];
  /** The paths that do. */
  loads: string[];
};

const edges = new Map<string, Edges>();

/**
 * A file's imports, the paths each would try and not find included: a file
 * added at one of those can take the import over.
 */
function edgesOf(file: string): Edges {
  const cached = edges.get(file);
  if (cached !== undefined) return cached;
  const result: Edges = { answers: [], loads: [] };
  if (CODE.test(file)) {
    for (const specifier of parseModule(file).specifiers) {
      const target = resolveImport(file, specifier);
      if (target === undefined) continue;
      const answers = [
        ...importCandidates(target),
        `${target}.js`,
        `${target}.mjs`,
      ];
      const loaded = answers.find((answer) => tree.has(answer));
      result.answers.push(...answers);
      if (loaded !== undefined) result.loads.push(loaded);
    }
  }
  edges.set(file, result);
  return result;
}

/** `file` and everything it loads, through any number of imports. */
function importedBy(file: string): Set<string> {
  const reached = new Set([file]);
  for (const at of reached) {
    for (const load of edgesOf(at).loads) reached.add(load);
  }
  return reached;
}

/** What the file declares it reads, each name checked to match something. */
function checkedReads(file: string): { paths: string[]; globs: RegExp[] } {
  const reads = CODE.test(file) ? readsOf(file) : undefined;
  if (reads === undefined) return { paths: [], globs: [] };
  const { paths } = reads;
  const globs = reads.globs.map((glob) => globPattern(glob));
  const stale = [
    ...paths.filter((name) => !tree.has(name)),
    ...reads.globs.filter(
      (_, n) => !tree.values().some((f) => globs[n]?.test(f)),
    ),
  ];
  if (stale.length > 0) {
    throw new Error(`${file}: test-reads matches no file: ${stale.join(' ')}`);
  }
  return { paths, globs };
}

/** The changed path that `test` reaches, by an import or a declaration. */
function changeReached(imported: ReadonlySet<string>): string | undefined {
  const reached = new Set(imported);
  for (const file of reached) {
    if (changedCode.has(file)) return file;
    const { answers, loads } = edgesOf(file);
    const { paths, globs } = checkedReads(file);
    const hit =
      answers.find((answer) => changedCode.has(answer)) ??
      changed.find(
        (name) => paths.includes(name) || globs.some((glob) => glob.test(name)),
      );
    if (hit !== undefined) return hit;
    for (const next of [...loads, ...paths]) reached.add(next);
  }
  return undefined;
}

/** Why `test` runs, or nothing when the branch cannot affect it. */
function reasonFor(test: string): string | undefined {
  const imported = importedBy(test);
  // Ahead of any early answer, so a stale name fails every run.
  for (const file of imported) checkedReads(file);
  const hit = changeReached(imported);
  if (hit !== undefined || readsOf(test) !== undefined) return hit;
  const silent = [...imported].find(
    (file) =>
      CODE.test(file) && readsFiles(file) && readsOf(file) === undefined,
  );
  return silent === undefined
    ? undefined
    : `undeclared: ${silent} can read files and has no test-reads`;
}

const manifestSchema = z.looseObject({ scripts: z.unknown() });

/** `package.json` less its `scripts`, which no test runs on. */
function dependencies(text: string): string {
  const { scripts: _, ...rest } = manifestSchema.parse(JSON.parse(text));
  return JSON.stringify(rest);
}

function groundChanged(): string | undefined {
  const selection = tree.has(SELECTION) ? importedBy(SELECTION) : new Set();
  return [...changedCode].find((file) => {
    if (file === 'package.json') {
      const old = before(file);
      return (
        old === undefined ||
        !tree.has(file) ||
        dependencies(old) !== dependencies(readFileSync(file, 'utf8'))
      );
    }
    return selection.has(file) || GROUND.some((ground) => ground.test(file));
  });
}

const reasons = new Map(tests.map((test) => [test, reasonFor(test)]));
const ground = groundChanged();
const everything = ground !== undefined && !ignoreGround;
const picked = tests.filter(
  (test) => everything || reasons.get(test) !== undefined,
);

const report = everything
  ? [`every test runs, since ${ground} changed`]
  : [
      `the branch reaches ${picked.length} of ${tests.length} test files`,
      ...picked.map((test) => `  ${test} <- ${reasons.get(test) ?? ''}`),
      ...(ground === undefined
        ? []
        : [`${ground} changed too, for which vet runs every test`]),
    ];
process.stderr.write(`test-selection: ${report.join('\n')}\n`);
process.stdout.write(picked.map((test) => `${test}\n`).join(''));
