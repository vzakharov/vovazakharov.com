/**
 * What a test reaches: what it imports, through any number of imports, and what
 * it and they declare they read. `scripts/test-selection.ts` picks tests by it
 * and `scripts/test-opens.ts` holds the files a test opened against it, so the
 * two cannot disagree on what a test was known to depend on. Every path is
 * relative to the working directory, the root of the repository it reads.
 */

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

import {
  importCandidates,
  parseModule,
  resolveImport,
} from './import-graph.ts';
import { globPattern, readsFiles, readsOf } from './test-reads.ts';

export const MAX_BUFFER = 256 * 1024 * 1024;

export const CODE = /\.[cm]?[jt]sx?$/;

/** Every file of the repository, untracked ones included, ignored ones not. */
export const tree = new Set(
  execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8', maxBuffer: MAX_BUFFER },
  )
    .split('\0')
    .filter((file) => file !== '' && existsSync(file)),
);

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

/** What picks the tests and what watches them, whose imports are ground too. */
const RUNNERS = ['scripts/test-selection.ts', 'scripts/test-opens.ts'];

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

type Reach = {
  /** Every path its code comes from, or would if a file were added there. */
  code: ReadonlySet<string>;
  /** Whether a declaration of its own, or of something it loads, names `file`. */
  reads: (file: string) => boolean;
};

/**
 * What `test` reaches. A declared path is followed through its own imports, as
 * a script the test spawns; a glob is not. Throws on a declared name that
 * matches no file.
 */
export function reachOf(test: string): Reach {
  const files = new Set([test]);
  const code = new Set<string>();
  const declared = new Set<string>();
  const patterns: RegExp[] = [];
  for (const file of files) {
    const { answers, loads } = edgesOf(file);
    const { paths, globs } = checkedReads(file);
    for (const answer of [file, ...answers]) code.add(answer);
    for (const name of paths) declared.add(name);
    patterns.push(...globs);
    for (const next of [...loads, ...paths]) files.add(next);
  }
  return {
    code,
    reads: (file) =>
      declared.has(file) || patterns.some((glob) => glob.test(file)),
  };
}

/** The file for which `test` runs on every branch: it can read files and does not say which. */
export function silentReader(test: string): string | undefined {
  if (readsOf(test) !== undefined) return undefined;
  return [...importedBy(test)].find(
    (file) =>
      CODE.test(file) && readsFiles(file) && readsOf(file) === undefined,
  );
}

const runners = new Set(
  RUNNERS.filter((file) => tree.has(file)).flatMap((file) => [
    ...importedBy(file),
  ]),
);

/** Whether a change to `file` has every test run, `package.json` aside. */
export const isGround = (file: string): boolean =>
  runners.has(file) || GROUND.some((ground) => ground.test(file));
