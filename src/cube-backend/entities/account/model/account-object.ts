import type {
  DurableObjectNamespace,
  DurableObjectState,
} from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { BYTES_32, REFUSALS } from '@/cube/shared/backend-protocol';

import {
  type AccountRecord,
  admitting,
  EMPTY_RECORD,
  RECORD,
  retiring,
} from './record';

/** What the Worker asks of one account's object. */
const ACCOUNT_OP = z.discriminatedUnion('op', [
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

const KEY = 'record';

/**
 * One account's Durable Object, named by its A. Each takes one request at a
 * time, so reading the record and writing it back is never interleaved.
 */
export class Account {
  readonly #state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.#state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const op = ACCOUNT_OP.parse(await request.json());
    const kept = await this.#state.storage.get(KEY);
    const record = kept === undefined ? EMPTY_RECORD : RECORD.parse(kept);
    const after = answered(record, op);
    if (after.record !== record)
      await this.#state.storage.put(KEY, after.record);
    return Response.json(after.answer);
  }
}

/** Asks the `Account` objects of `namespace`, each found by its A. */
export const durableAccounts =
  (namespace: DurableObjectNamespace): AskAccount =>
  async (address, op) => {
    const response = await namespace
      .getByName(address)
      .fetch('https://account/', { method: 'POST', body: JSON.stringify(op) });
    if (!response.ok)
      throw new Error(`The account answered ${response.status}`);
    return ANSWER.parse(await response.json());
  };
