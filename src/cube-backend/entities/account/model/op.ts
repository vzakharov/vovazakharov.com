import { z } from 'zod';

import { BYTES_32, REFUSALS } from '@/cube/shared/backend-protocol';

import { type AccountRecord, admitting, retiring } from './record';

/** What the Worker asks of one account's object. */
export const ACCOUNT_OP = z.discriminatedUnion('op', [
  z.object({ op: z.literal('admit'), hash: BYTES_32 }),
  z.object({ op: z.literal('retire') }),
]);

export type AccountOp = z.infer<typeof ACCOUNT_OP>;

/** The object's answer: why it refused, or null for done. */
export const ANSWER = z.object({ refusal: z.enum(REFUSALS).nullable() });

export type AccountAnswer = z.infer<typeof ANSWER>;

/** Asks the account kept under `address` to carry out `op`. */
export type AskAccount = (
  address: string,
  op: AccountOp,
) => Promise<AccountAnswer>;

/** `record` after `op`, and the answer to send back. */
export function answered(
  record: AccountRecord,
  op: AccountOp,
): { record: AccountRecord; answer: AccountAnswer } {
  if (op.op === 'retire')
    return { record: retiring(record), answer: { refusal: null } };
  const next = admitting(record, op.hash);
  return typeof next === 'string'
    ? { record, answer: { refusal: next } }
    : { record: next, answer: { refusal: null } };
}
