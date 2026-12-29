#!/usr/bin/env node

/**
 * Clusters inside a slice or a sub-slice that would make a sub-slice of their
 * own, and inside a segment of an app layer that would make slices below it,
 * run from the repository root:
 *
 *   pnpm masd:clusters
 *
 * A gate: it exits 1 while it prints a cluster. A candidate is a file's
 * dominator subtree — the file and everything inside its unit reached only
 * through it — so what it becomes has one door, the root, and that door becomes
 * its barrel. Kept when:
 *
 * - its root is no door and no barrel: a subtree rooted at a file the unit is
 *   entered by reaches no further in than the unit's own entry does;
 * - it holds at least two files;
 * - its root carries no `// masd-disable cluster -- <why>`, which the operator
 *   approves for a cluster that should stay where it is;
 * - splitting it off raises the modularity of the unit's own graph, not the
 *   app's (`scripts/masd-check.README.md` says why).
 *
 * In a slice or a sub-slice, also when:
 *
 * - its root sits in the unit itself, not in one of its sub-slices, which are
 *   reported as units of their own;
 * - what it leaves is still a unit: the cut's gain is the same for both sides,
 *   so a leftover too thin to be one means the cut went around the unit rather
 *   than through it. Barrels aside, imports join the unit's files into pieces,
 *   and what the cluster leaves of its own piece has to be one piece of at least
 *   two files; where it leaves nothing of it, another piece has to hold at least
 *   two;
 * - it is not just whole segments or sub-slices, where the tree has already
 *   cut, the files loose at the unit's root counting as one part.
 *
 * An app segment is one unit whatever folders it holds, and a cluster there
 * moves down a layer, so none of those three spares it. Only the wiring itself
 * is passed over: a cluster whose root no file but barrels reaches.
 *
 * Per unit it prints the best candidate and each next best that overlaps none
 * already printed. Reads `src/` and the routers under the working directory.
 */

import path from 'node:path';

import { isPublicApi } from '../eslint/masd-graph.ts';
import { appFiles } from './lib/import-graph.ts';
import { carriesMarker } from './lib/masd-marker.ts';
import {
  appSegmentOf,
  childOf,
  cutGain,
  edgesWithin,
  importsOf,
  sliceOf,
  unitsOf,
} from './lib/slice-graph.ts';

/** `shared`: what the cluster takes from the rest, which has to sit below both. */
type Cluster = {
  root: string;
  members: readonly string[];
  shared: readonly string[];
  gain: number;
};

/** The units searched together, and what is said of a cluster in one. */
type Kind = {
  /** What the summary line calls them. */
  unitNoun: string;
  /** Those a shipped file sits in, outermost first. */
  unitsHolding: (file: string) => readonly string[];
  /**
   * Whether a cluster moves to a layer below, rather than into a sub-slice
   * beside the rest. Where it does, what it leaves may be as thin as one file
   * of wiring, and folders around it are no cut already made.
   */
  isMovedDown: boolean;
  /** What is said of the files a cluster takes from the rest. */
  takingNote: string;
  remedy: string;
};

const KINDS: readonly Kind[] = [
  {
    unitNoun: 'slices and sub-slices',
    unitsHolding: (file) => {
      const slice = sliceOf(file);
      return slice === undefined ? [] : unitsOf(file, slice);
    },
    isMovedDown: false,
    takingNote: 'it takes from the rest, a sub-slice below both:',
    remedy:
      'Cut each into a sub-slice entered by its root, and what it takes from the rest into a sub-slice of its own unless the rest is nothing more.',
  },
  {
    unitNoun: 'app segments',
    unitsHolding: (file) => {
      const segment = appSegmentOf(file);
      return segment === undefined ? [] : [segment];
    },
    isMovedDown: true,
    takingNote: 'it takes from the rest, which goes below with it:',
    remedy:
      'An app layer holds wiring alone: move each to the slices below it that its nouns name, by "Cutting a domain into slices" in .claude/rules/masd.md.',
  },
];

const KEEPING =
  'Where one should stay, ask the operator, and on their yes put "// masd-disable cluster -- <why it stays>" in its root.';

/**
 * Each file's immediate dominator, entered from `entries`: Cooper, Harvey and
 * Kennedy's iteration over reverse postorder. An entry's is `undefined`.
 */
function dominators(
  entries: readonly string[],
  below: (file: string) => readonly string[],
): Map<string, string | undefined> {
  const postorder: string[] = [];
  const visited = new Set<string>();
  const visit = (file: string): void => {
    if (visited.has(file)) return;
    visited.add(file);
    for (const target of below(file)) visit(target);
    postorder.push(file);
  };
  for (const entry of entries) visit(entry);
  const order = new Map(postorder.map((file, index) => [file, index]));
  const above = new Map<string, string[]>();
  for (const file of postorder) {
    for (const target of below(file)) {
      above.set(target, [...(above.get(target) ?? []), file]);
    }
  }

  // `null` is the virtual root standing above every entry.
  const idom = new Map<string, string | null>(
    entries.map((entry) => [entry, null]),
  );
  const rank = (file: string | null) =>
    file === null ? Infinity : (order.get(file) ?? -1);
  const intersect = (a: string | null, b: string | null): string | null => {
    while (a !== b) {
      while (rank(a) < rank(b)) a = a === null ? a : (idom.get(a) ?? null);
      while (rank(b) < rank(a)) b = b === null ? b : (idom.get(b) ?? null);
    }
    return a;
  };
  const entrySet = new Set(entries);
  for (let changed = true; changed; ) {
    changed = false;
    for (const file of postorder.toReversed()) {
      if (entrySet.has(file)) continue;
      const known = (above.get(file) ?? []).filter((pred) => idom.has(pred));
      const [first, ...rest] = known;
      if (first === undefined) continue;
      let next: string | null = first;
      for (const pred of rest) next = intersect(next, pred);
      if (idom.get(file) !== next) {
        idom.set(file, next);
        changed = true;
      }
    }
  }
  return new Map([...idom].map(([file, dom]) => [file, dom ?? undefined]));
}

/** `files` as the pieces their imports join them into, either direction counting. */
function piecesOf(
  files: readonly string[],
  imports: ReadonlyMap<string, ReadonlySet<string>>,
): Array<ReadonlySet<string>> {
  const pieces = new Map(files.map((file) => [file, new Set([file])]));
  for (const [from, to] of edgesWithin(files, imports)) {
    const piece = pieces.get(from);
    const joined = pieces.get(to);
    if (piece === undefined || joined === undefined || piece === joined) {
      continue;
    }
    for (const file of joined) {
      piece.add(file);
      pieces.set(file, piece);
    }
  }
  return [...new Set(pieces.values())];
}

/** Every file outside `start` that following `next` from it leads to. */
function beyond(
  start: ReadonlySet<string>,
  next: (file: string) => readonly string[],
): Set<string> {
  const found = new Set<string>();
  const stack = [...start].flatMap((file) => next(file));
  for (let file = stack.pop(); file !== undefined; file = stack.pop()) {
    if (start.has(file) || found.has(file)) continue;
    found.add(file);
    stack.push(...next(file));
  }
  return found;
}

function unitClusters(
  unit: string,
  members: readonly string[],
  imports: ReadonlyMap<string, ReadonlySet<string>>,
  { unitsHolding, isMovedDown }: Kind,
): Cluster[] {
  const inUnit = new Set(members);
  const below = (file: string) =>
    [...(imports.get(file) ?? [])].filter((target) => inUnit.has(target));
  const edges = edgesWithin(members, imports);
  if (edges.length === 0) return [];
  const importers = Map.groupBy(edges, ([, to]) => to);
  const above = (file: string) =>
    (importers.get(file) ?? []).map(([from]) => from);
  const doors = new Set(
    [...imports]
      .filter(([from]) => !inUnit.has(from))
      .flatMap(([, targets]) => [...targets])
      .filter((target) => inUnit.has(target)),
  );
  const entries = members.filter(
    (file) => doors.has(file) || !importers.has(file),
  );
  const idom = dominators(entries, below);
  const children = Map.groupBy(
    [...idom].filter(([, dom]) => dom !== undefined),
    ([, dom]) => dom ?? '',
  );
  const subtree = (root: string): Set<string> => {
    const found = new Set<string>();
    const stack = [root];
    for (let file = stack.pop(); file !== undefined; file = stack.pop()) {
      found.add(file);
      stack.push(...(children.get(file) ?? []).map(([child]) => child));
    }
    return found;
  };

  const pieces = piecesOf(
    members.filter((file) => !isPublicApi(file)),
    imports,
  );
  const leavesUnit = (cluster: ReadonlySet<string>, root: string): boolean => {
    const own = pieces.find((piece) => piece.has(root)) ?? new Set<string>();
    const rest = [...own].filter((file) => !cluster.has(file));
    return rest.length === 0
      ? pieces.some((piece) => piece !== own && piece.size > 1)
      : rest.length > 1 && piecesOf(rest, imports).length === 1;
  };

  const partOf = (file: string) => childOf(file, unit) ?? unit;
  const parts = Map.groupBy(members, partOf);
  const isWholeParts = (cluster: ReadonlySet<string>): boolean =>
    [...cluster].every((file) =>
      (parts.get(partOf(file)) ?? []).every((peer) => cluster.has(peer)),
    );

  const isUnderWiring = (root: string): boolean =>
    [...beyond(new Set([root]), above)].some((file) => !isPublicApi(file));

  const roots = members.filter((file) => unitsHolding(file).at(-1) === unit);
  const candidates: Cluster[] = [];
  for (const root of roots) {
    if (doors.has(root) || isPublicApi(root) || !idom.has(root)) {
      continue;
    }
    const cluster = subtree(root);
    if (
      cluster.size < 2 ||
      (isMovedDown
        ? !isUnderWiring(root)
        : !leavesUnit(cluster, root) || isWholeParts(cluster)) ||
      carriesMarker(root, 'cluster')
    ) {
      continue;
    }
    candidates.push({
      root,
      members: [...cluster].toSorted(),
      // Left with the rest, which still imports the root, these would close a
      // cycle between the two. None imports the cluster back: the files form
      // no cycle, so nothing the cluster reaches reaches it.
      shared: [...beyond(cluster, below)].toSorted(),
      gain: cutGain(cluster, edges),
    });
  }

  const taken = new Set<string>();
  return candidates
    .filter((candidate) => candidate.gain > 0)
    .toSorted((a, b) => b.gain - a.gain)
    .filter((candidate) => {
      if (candidate.members.some((file) => taken.has(file))) return false;
      for (const file of candidate.members) taken.add(file);
      return true;
    });
}

/** Each unit of one kind, with every shipped file under it. */
function units(
  files: readonly string[],
  { unitsHolding }: Kind,
): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const file of files) {
    for (const unit of unitsHolding(file)) {
      found.set(unit, [...(found.get(unit) ?? []), file]);
    }
  }
  return found;
}

/**
 * `files` and `imports` with each generated `<name>.shader.generated.ts` that has a
 * `<name>.ts` beside it folded into that file: a floor written half in WGSL is
 * one module in two languages, and its twin no cluster of its own.
 */
function foldTwins(
  files: readonly string[],
  imports: ReadonlyMap<string, ReadonlySet<string>>,
): { files: string[]; imports: Map<string, Set<string>> } {
  const present = new Set(files);
  const into = (file: string): string => {
    const own = file.replace(/\.shader\.generated\.ts$/, '.ts');
    return own !== file && present.has(own) ? own : file;
  };
  const folded = new Map<string, Set<string>>();
  for (const [from, targets] of imports) {
    const merged = folded.get(into(from)) ?? new Set();
    for (const to of targets) merged.add(into(to));
    merged.delete(into(from));
    folded.set(into(from), merged);
  }
  return {
    files: files.filter((file) => into(file) === file),
    imports: folded,
  };
}

/** What is said of the units of one kind; nothing where the tree has none. */
function reportOn(
  kind: Kind,
  files: readonly string[],
  imports: ReadonlyMap<string, ReadonlySet<string>>,
): { lines: string[]; flagged: number } {
  const all = units(files, kind);
  if (all.size === 0) return { lines: [], flagged: 0 };
  const lines: string[] = [];
  let flagged = 0;
  for (const [unit, members] of [...all].toSorted(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const clusters = unitClusters(unit, members, imports, kind);
    if (clusters.length === 0) continue;
    flagged++;
    lines.push(`${unit} (${members.length} files)`);
    for (const { root, members: cluster, shared, gain } of clusters) {
      lines.push(
        `  ${path.relative(unit, root)}: ${cluster.length} files, ΔQ ${gain.toPrecision(2)}`,
        ...cluster.map((file) => `    ${path.relative(unit, file)}`),
      );
      if (shared.length > 0) {
        lines.push(
          `    ${kind.takingNote}`,
          ...shared.map((file) => `      ${path.relative(unit, file)}`),
        );
      }
    }
  }
  lines.push(`${flagged} of ${all.size} ${kind.unitNoun} hold a cluster.`);
  if (flagged > 0) lines.push(`${kind.remedy} ${KEEPING}`);
  return { lines, flagged };
}

const shipped = appFiles();
const { files, imports } = foldTwins(shipped, importsOf(shipped));
const reports = KINDS.map((kind) => reportOn(kind, files, imports));
process.stdout.write(
  reports
    .flatMap(({ lines }) => lines)
    .map((line) => `${line}\n`)
    .join(''),
);
process.exitCode = reports.some(({ flagged }) => flagged > 0) ? 1 : 0;
