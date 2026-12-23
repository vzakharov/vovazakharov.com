import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { BYTES_32, REFUSALS } from '@/cube/shared/backend-protocol';

import { type AccountRecord, admitting, retiring } from './record';

/** What the Worker tells one account's object to do. */
export const ACCOUNT_COMMAND = z.discriminatedUnion('command', [
  z.object({ command: z.literal('admit'), hash: BYTES_32 }),
  z.object({ command: z.literal('retire') }),
]);

export type AccountCommand = z.infer<typeof ACCOUNT_COMMAND>;

/**
 * The object's answer: why it refused, or null for done, and the hashes of all
 * the keys it ever retired, which `retire` alone gives, so that one told of
 * again ends the sessions an earlier one failed to.
 */
export const ANSWER = z.object({
  refusal: z.enum(REFUSALS).nullable(),
  retired: z.array(BYTES_32),
});

export type AccountAnswer = z.infer<typeof ANSWER>;

/** Asks the account kept under `address` to carry out `command`. */
export type AskAccount = (
  address: string,
  command: AccountCommand,
) => Promise<AccountAnswer>;

/** `record` after `command`, and the answer to send back. */
export function answered(
  record: AccountRecord,
  command: AccountCommand,
): { record: AccountRecord; answer: AccountAnswer } {
  if (command.command === 'retire') {
    const after = retiring(record);
    return {
      record: after,
      answer: { refusal: null, ...pick(after, 'retired') },
    };
  }
  const next = admitting(record, command.hash);
  return typeof next === 'string'
    ? { record, answer: { refusal: next, retired: [] } }
    : { record: next, answer: { refusal: null, retired: [] } };
}
