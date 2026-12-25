import { z } from 'zod';

import { bytes32Schema, REFUSALS } from '@/cube/shared/backend-protocol';

import { type AccountRecord, admitting, retiring } from './record';

/** What the Worker tells one account's object to do. */
export const accountCommandSchema = z.discriminatedUnion('command', [
  z.object({ command: z.literal('admit'), hash: bytes32Schema }),
  z.object({ command: z.enum(['keys', 'retire']) }),
]);

export type AccountCommand = z.infer<typeof accountCommandSchema>;

/**
 * The object's answer: why it refused, or null for done, and the hashes of all
 * the keys it ever held, which `admit` leaves out. Those retired earlier are
 * among them, so that a deletion that failed halfway can be asked for again.
 */
export const answerSchema = z.object({
  refusal: z.enum(REFUSALS).nullable(),
  keys: z.array(bytes32Schema),
});

export type AccountAnswer = z.infer<typeof answerSchema>;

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
  if (command.command !== 'admit') {
    const after = retiring(record);
    return {
      record: command.command === 'retire' ? after : record,
      answer: { refusal: null, keys: after.retired },
    };
  }
  const next = admitting(record, command.hash);
  return typeof next === 'string'
    ? { record, answer: { refusal: next, keys: [] } }
    : { record: next, answer: { refusal: null, keys: [] } };
}
