import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  bytes32Schema,
  type Refusal,
  REFUSALS,
} from '@/cube/shared/backend-protocol';

import {
  type AccountRecord,
  admitting,
  recordSchema,
  retiring,
} from './record';

/**
 * What the Worker tells one account's object to do. `retire` ends the key
 * hashing to `hash` and no other, or, with none, whichever the record holds.
 */
export const accountCommandSchema = z.discriminatedUnion('command', [
  z.object({ command: z.literal('admit'), hash: bytes32Schema }),
  z.object({ command: z.literal('keys') }),
  z.object({ command: z.literal('retire'), hash: bytes32Schema.optional() }),
]);

export type AccountCommand = z.infer<typeof accountCommandSchema>;

/**
 * The object's answer: why it refused, or null for done, and the hashes the
 * record then holds. Those retired earlier are among them, so that a deletion
 * that failed halfway can be asked for again.
 */
export const answerSchema = recordSchema
  .pick({ current: true, retired: true })
  .extend({ refusal: z.enum(REFUSALS).nullable() });

export type AccountAnswer = z.infer<typeof answerSchema>;

/** Asks the account kept under `address` to carry out `command`. */
export type AskAccount = (
  address: string,
  command: AccountCommand,
) => Promise<AccountAnswer>;

/** `record` after `command`, or why it stays as it was. */
function after(
  record: AccountRecord,
  command: AccountCommand,
): AccountRecord | Refusal {
  switch (command.command) {
    case 'admit': {
      return admitting(record, command.hash);
    }
    case 'keys': {
      return record;
    }
    case 'retire': {
      const { hash = record.current } = command;
      return hash === record.current ? retiring(record) : record;
    }
    default: {
      return command satisfies never;
    }
  }
}

/** `record` after `command`, and the answer to send back. */
export function answered(
  record: AccountRecord,
  command: AccountCommand,
): { record: AccountRecord; answer: AccountAnswer } {
  const next = after(record, command);
  const refusal = typeof next === 'string' ? next : null;
  const kept = typeof next === 'string' ? record : next;
  return {
    record: kept,
    answer: { ...pick(kept, 'current', 'retired'), refusal },
  };
}
