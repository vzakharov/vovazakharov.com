/**
 * `copies.json` beside a board's file: the artifact each claude.ai account has of
 * the board (`.claude/rules/boards.md`). `.claude/hooks/board-notice.py` computes
 * the same key and reads the same file.
 */
import { createHash } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';

const copiesSchema = z.record(
  z.string().regex(/^[\da-f]{12}$/),
  z.string().regex(/^https:\/\/claude\.ai\/artifact\/[\w-]+$/),
);
type Copies = z.infer<typeof copiesSchema>;

export const copiesFile = (board: string): string =>
  path.join(path.dirname(board), 'copies.json');

export const parseCopies = (text: string): Copies =>
  copiesSchema.parse(JSON.parse(text));

export const accountKey = (organization: string): string =>
  createHash('sha256').update(organization).digest('hex').slice(0, 12);

/** What a session on `organization`'s account does with a board it just built; `file` is the `copies.json` to name. */
export function copyNotice(
  copies: Copies,
  organization: string | undefined,
  file: string,
): string {
  if (organization === undefined || organization === '')
    return `no CLAUDE_CODE_ORGANIZATION_UUID, so no telling which copy in ${file} is this account's`;
  const key = accountKey(organization);
  const url = copies[key];
  return url === undefined
    ? `this claude.ai account (${key}) has no copy in ${file}: find the board among its artifacts or publish a new one, then add "${key}": "<artifact url>" there`
    : `this claude.ai account's copy: ${url} — publish over it`;
}
