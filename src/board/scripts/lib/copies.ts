/**
 * Where a board is published: one artifact per claude.ai account the operator
 * works from, since an artifact opens only on the account that published it.
 * `copies.json` beside the board's file maps an account's key to its copy's
 * address. The key is a hash of the organization's uuid, so a public repo does
 * not say which organizations those are; `.claude/hooks/board-notice.py`
 * computes the same key and reads the same file.
 */
import { createHash } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';

const Copies = z.record(
  z.string().regex(/^[\da-f]{12}$/),
  z.string().regex(/^https:\/\/claude\.ai\/artifact\/[\w-]+$/),
);
type Copies = z.infer<typeof Copies>;

export const copiesFile = (board: string): string =>
  path.join(path.dirname(board), 'copies.json');

export const parseCopies = (text: string): Copies =>
  Copies.parse(JSON.parse(text));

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
