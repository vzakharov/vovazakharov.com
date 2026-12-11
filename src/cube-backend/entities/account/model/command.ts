import { z } from 'zod';

import { BYTES_32, REFUSALS } from '@/cube/shared/backend-protocol';

import { type AccountRecord, admitting, retiring } from './record';

/** What the Worker tells one account's object to do: admit a key, or retire the current one. */
export const ACCOUNT_COMMAND = z.discriminatedUnion('command', [
  z.object({ command: z.literal('admit'), hash: BYTES_32 }),
  z.object({ command: z.literal('retire') }),
]);

export type AccountCommand = z.infer<typeof ACCOUNT_COMMAND>;

/** The object's answer: why it refused, or null for done. */
export const ANSWER = z.object({ refusal: z.enum(REFUSALS).nullable() });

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
  if (command.command === 'retire')
    return { record: retiring(record), answer: { refusal: null } };
  const next = admitting(record, command.hash);
  return typeof next === 'string'
    ? { record, answer: { refusal: next } }
    : { record: next, answer: { refusal: null } };
}
