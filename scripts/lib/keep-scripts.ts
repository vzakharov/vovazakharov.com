/**
 * Keeps serving the files of earlier builds for a while. A build names its
 * scripts by what is in them and a deploy replaces the whole site, so a page
 * left open would otherwise ask, late, for a script that is no longer there.
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/** How long after the first build without it a file is still served. */
export const KEPT_MS = 3 * 24 * 60 * 60 * 1000;

/** When each kept file the last build lacked was first lacked, in ms. */
const replacedSchema = z.record(z.string(), z.number());

const filesIn = (directory: string): string[] =>
  existsSync(directory)
    ? readdirSync(directory, { withFileTypes: true, recursive: true })
        .filter((entry) => entry.isFile())
        .map((entry) =>
          path.relative(directory, path.join(entry.parentPath, entry.name)),
        )
    : [];

const copied = (from: string, to: string): void => {
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
};

/**
 * Adds to the build in `out` the files of earlier builds it lacks, and leaves
 * `kept` holding both for the next run. Returns what it added to `out`.
 */
export function keepScripts(
  out: string,
  kept: string,
  now: number,
): { files: number; bytes: number } {
  const built = path.join(out, '_next', 'static');
  const held = path.join(kept, 'static');
  const notes = path.join(kept, 'replaced.json');
  const made = filesIn(built);
  if (made.length === 0) throw new Error(`${built} holds no build`);
  const before = existsSync(notes)
    ? replacedSchema.parse(JSON.parse(readFileSync(notes, 'utf8')))
    : {};

  const replaced: Record<string, number> = {};
  let bytes = 0;
  const own = new Set(made);
  for (const file of filesIn(held)) {
    if (own.has(file)) continue;
    const at = path.join(held, file);
    const since = before[file] ?? now;
    if (now - since > KEPT_MS) {
      rmSync(at);
      continue;
    }
    replaced[file] = since;
    bytes += statSync(at).size;
    copied(at, path.join(built, file));
  }
  for (const file of made) {
    copied(path.join(built, file), path.join(held, file));
  }
  writeFileSync(notes, JSON.stringify(replaced));
  return { files: Object.keys(replaced).length, bytes };
}
