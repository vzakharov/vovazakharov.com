/**
 * The staleness bookkeeping every committed-render script shares: read the
 * manifest beside each render, hash what the render is derived from, produce
 * what drifted, prune what no longer has a source, and — under `--check` —
 * report all of that without writing.
 *
 * Staleness goes through a recorded hash rather than a byte comparison because
 * a re-render is not reproducible: PNG encoding and PDF output both vary across
 * Chromium versions, so an unchanged source would look changed on another
 * machine.
 *
 * The caller renders, handed every stale entry at once so one browser or one
 * dev server covers the batch, and awaited so the prune and the manifest write
 * see what it produced.
 */

/* eslint-disable no-console -- stdout is the calling script's interface:
   progress, the `--check` staleness report and the prune log are what a human
   runs it for. The rule stays `error` in the app, where a stray log ships to a
   user. */

import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import type { Labeled } from '@/kernel/shared/typings';

import { REPO_ROOT } from './repo-root.ts';
import { filesUnder } from './site-tree.ts';

export type Renderable = {
  /** Absolute path of the file the render produces. */
  outputPath: string;
  /**
   * The hash of everything the render is derived from. Absent where this run
   * cannot tell: the entry is rendered whatever its manifest says, and left out
   * of it, so the next run that can tell renders it again.
   */
  sourceHash?: string;
};

export type ManifestRoots = {
  /**
   * The roots under which this job's renders live, walked for manifests so a
   * render whose source is gone is still found and pruned.
   */
  manifestDirs: string[];
};

/** All the bookkeeping reads of a job, which is what keeps it blind to the entry type. */
type ManifestLayout = ManifestRoots & {
  /** The manifest's file name, written into each directory that holds a render. */
  manifestName: string;
  /** Whether a file already in a render directory is one this job produces. */
  isOutput: (fileName: string) => boolean;
};

/** `label` names the unit in the log line, e.g. `'Open Graph card'`. */
export type RenderJob<T extends Renderable> = ManifestLayout &
  Labeled & {
    /** Every render the sources now ask for. */
    entries: T[];
    render: (stale: T[]) => void | Promise<void>;
  };

/** Output file name → the hash of the source it was rendered from. */
const manifestSchema = z.record(z.string(), z.string());

function readManifest(manifestPath: string): Record<string, string> {
  if (!fs.existsSync(manifestPath)) return {};

  return manifestSchema.parse(
    JSON.parse(fs.readFileSync(manifestPath, 'utf8')),
    { error: () => `Malformed render manifest: ${manifestPath}` },
  );
}

function manifestPathFor(layout: ManifestLayout, outputPath: string): string {
  return path.join(path.dirname(outputPath), layout.manifestName);
}

function isStale(layout: ManifestLayout, entry: Renderable): boolean {
  const recorded = readManifest(manifestPathFor(layout, entry.outputPath))[
    path.basename(entry.outputPath)
  ];

  return (
    entry.sourceHash === undefined ||
    recorded !== entry.sourceHash ||
    !fs.existsSync(entry.outputPath)
  );
}

/**
 * Walked rather than derived from the entries, so removing the last render in a
 * directory still surfaces the manifest it leaves behind. A root that is not
 * there yet holds no manifest: the job's first render is what creates it.
 */
function manifestFiles(layout: ManifestLayout): string[] {
  return layout.manifestDirs
    .filter((dir) => fs.existsSync(dir))
    .flatMap((dir) => filesUnder(dir))
    .filter((file) => path.basename(file) === layout.manifestName);
}

/**
 * The renders — recorded or on disk — that no source asks for any more. An
 * entry's directory may not exist yet: its first render creates it.
 */
function orphans(layout: ManifestLayout, entries: Renderable[]): string[] {
  const wanted = new Set(entries.map((entry) => entry.outputPath));
  const directories = new Set(
    [
      ...entries.map((entry) => path.dirname(entry.outputPath)),
      ...manifestFiles(layout).map((file) => path.dirname(file)),
    ].filter((dir) => fs.existsSync(dir)),
  );

  return [
    ...new Set(
      [...directories].flatMap((dir) =>
        [
          ...Object.keys(readManifest(path.join(dir, layout.manifestName))),
          ...fs.readdirSync(dir).filter((name) => layout.isOutput(name)),
        ].map((name) => path.join(dir, name)),
      ),
    ),
  ].filter((outputPath) => !wanted.has(outputPath));
}

/**
 * Rewrites each manifest to exactly the renders its directory now holds, and
 * removes the one a directory no longer needs.
 */
function writeManifests(layout: ManifestLayout, entries: Renderable[]): void {
  const grouped = new Map<string, Renderable[]>();

  for (const entry of entries) {
    const manifestPath = manifestPathFor(layout, entry.outputPath);
    grouped.set(manifestPath, [...(grouped.get(manifestPath) ?? []), entry]);
  }

  for (const manifestPath of manifestFiles(layout)) {
    if (!grouped.has(manifestPath)) fs.rmSync(manifestPath);
  }

  for (const [manifestPath, group] of grouped) {
    const recorded = group
      .flatMap(
        ({ outputPath, sourceHash }): Array<[string, string]> =>
          sourceHash === undefined
            ? []
            : [[path.basename(outputPath), sourceHash]],
      )
      .toSorted(([a], [b]) => a.localeCompare(b));

    fs.writeFileSync(
      manifestPath,
      `${JSON.stringify(Object.fromEntries(recorded), undefined, 2)}\n`,
    );
  }
}

/** `--check` reports staleness and exits non-zero; without it, the drift is repaired. */
export async function runRenderJob<T extends Renderable>(
  job: RenderJob<T>,
  checkOnly: boolean,
): Promise<void> {
  const stale = job.entries.filter((entry) => isStale(job, entry));
  const gone = orphans(job, job.entries);

  console.log(
    `${job.entries.length} ${job.label}(s) asked for, ` +
      `${stale.length} to render, ${gone.length} stale render(s) to prune.`,
  );

  if (checkOnly) {
    for (const entry of stale)
      console.log(`  stale:   ${path.relative(REPO_ROOT, entry.outputPath)}`);
    for (const outputPath of gone)
      console.log(`  orphan:  ${path.relative(REPO_ROOT, outputPath)}`);
    process.exitCode = stale.length > 0 || gone.length > 0 ? 1 : 0;
    return;
  }

  if (stale.length > 0) await job.render(stale);

  for (const outputPath of gone) {
    if (fs.existsSync(outputPath)) fs.rmSync(outputPath);
    console.log(`  pruned ${path.relative(REPO_ROOT, outputPath)}`);
  }

  writeManifests(job, job.entries);
}
