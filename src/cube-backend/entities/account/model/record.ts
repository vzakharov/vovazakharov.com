import { createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';

import type { Refusal } from '@/cube/shared/backend-protocol';

import { account } from './table';

/**
 * One Google account's record, kept under A = HMAC(S, "account" ‖ googleId): the
 * SHA-256 of the cube key it holds, those of the keys "Delete my data"
 * retired, and whether it is banned. It outlives a deletion, being what
 * keeps a ban and refuses a second key. Its table row parses into it, the
 * JSON Drizzle reads back being checked for the list of keys it must be.
 */
export const RECORD = createSelectSchema(account, {
  retired: z.array(z.string()),
}).omit({ id: true });

export type AccountRecord = z.infer<typeof RECORD>;

export const EMPTY_RECORD: AccountRecord = {
  current: null,
  retired: [],
  banned: false,
};

/**
 * `record` once the key hashing to `hash` signs in, or why it may not: a
 * record holding no key takes the first one offered that was never retired,
 * and then that key alone.
 */
export function admitting(
  record: AccountRecord,
  hash: string,
): AccountRecord | Refusal {
  if (record.banned) return 'banned';
  if (record.current === hash) return record;
  if (record.retired.includes(hash)) return 'retired';
  if (record.current !== null) return 'other';
  return { ...record, current: hash };
}

/** `record` with its key retired, so that key never signs in again. */
export const retiring = (record: AccountRecord): AccountRecord =>
  record.current === null
    ? record
    : {
        ...record,
        current: null,
        retired: [...record.retired, record.current],
      };

/** `record` holding the retired key of `hash` again, the one it held meanwhile retired in its place. */
export function restoring(record: AccountRecord, hash: string): AccountRecord {
  const { retired } = retiring(record);
  return {
    ...record,
    current: hash,
    retired: retired.filter((old) => old !== hash),
  };
}
