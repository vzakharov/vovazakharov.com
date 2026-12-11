import { z } from 'zod';

import type { Refusal } from '@/cube/shared/backend-protocol';

/**
 * One Google account's record, kept under A = HMAC(S, "account" ‖ googleId): the
 * SHA-256 of the cube key it holds, those of the keys "Delete my data"
 * retired, and whether it is banned. It outlives a deletion, being what
 * keeps a ban and refuses a second key.
 */
const RECORD = z.object({
  current: z.string().nullable(),
  retired: z.array(z.string()),
  banned: z.boolean(),
});

export type AccountRecord = z.infer<typeof RECORD>;

export const EMPTY_RECORD: AccountRecord = {
  current: null,
  retired: [],
  banned: false,
};

/** The record as its table row holds it: the retired keys as JSON, the ban as 0 or 1. */
export const RECORD_ROW = z.object({
  current: z.string().nullable(),
  retired: z.string(),
  banned: z.number(),
});

export type RecordRow = z.infer<typeof RECORD_ROW>;

export const recordOf = ({
  current,
  retired,
  banned,
}: RecordRow): AccountRecord =>
  RECORD.parse({
    current,
    retired: JSON.parse(retired) as unknown,
    banned: banned === 1,
  });

export const rowOf = ({
  current,
  retired,
  banned,
}: AccountRecord): RecordRow => ({
  current,
  retired: JSON.stringify(retired),
  banned: banned ? 1 : 0,
});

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
