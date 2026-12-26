/**
 * Fails when a branch marks cards on a board as new and leaves older marks
 * beside them, which sends the operator's New button back to what they have
 * seen (`.claude/rules/boards.md`). The branch is read against its merge base
 * with the default branch, so taking the base in brings that base's marks under
 * the check too; with no base to read, it passes and says so.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { decodeMarks, type Mark } from './lib/board-file.ts';
import { boardFiles, boardOf } from './lib/board-paths.ts';
import { leftoverMarks } from './lib/leftover-marks.ts';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const CHANGED_FILES = 'src/kernel/scripts/lib/changed-files.sh';

const git = (...args: string[]): string =>
  execFileSync('git', args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

function mergeBase(): string | undefined {
  const { status, stdout } = spawnSync(
    'bash',
    ['-c', `source ${CHANGED_FILES} && merge_base_with_default`],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  return status === 0 ? stdout.trim() : undefined;
}

/** The marks in each board file among `files`, read by `read`, under its board. */
async function marksOf(
  files: readonly string[],
  read: (file: string) => string | Promise<string>,
): Promise<Map<string, Mark[]>> {
  const marks = new Map<string, Mark[]>();
  await Promise.all(
    files.map(async (file) => {
      const board = boardOf(file);
      if (board === undefined) return;
      const found = decodeMarks(await read(file));
      marks.set(board, [...(marks.get(board) ?? []), ...found]);
    }),
  );
  return marks;
}

const base = mergeBase();
if (base === undefined) {
  process.stdout.write(
    'board-marks: skipped — no base to read the boards against\n',
  );
} else {
  const before = await marksOf(
    git('ls-tree', '-r', '--name-only', base, '--', 'src').trim().split('\n'),
    (file) => git('show', `${base}:${file}`),
  );
  const after = await marksOf(await boardFiles(), async (file) =>
    readFile(path.join(REPO_ROOT, file), 'utf8'),
  );
  const findings = [...after].flatMap(([board, marks]) => {
    const left = leftoverMarks(before.get(board) ?? [], marks);
    return left.length === 0 ? [] : [{ board, left }];
  });
  for (const { board, left } of findings)
    process.stderr.write(
      `src/${board}: ${left.length} item(s) still marked new from before this branch: ${left.join(', ')}\n`,
    );
  if (findings.length > 0)
    throw new Error(
      'this branch marks news of its own, so the older `fresh: true` lines come off (.claude/rules/boards.md)',
    );
}
