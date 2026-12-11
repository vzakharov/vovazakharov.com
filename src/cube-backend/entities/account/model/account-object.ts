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
  RECORD_ROW,
  recordOf,
  retiring,
  rowOf,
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

/**
 * The object's one table, holding its record in one row: an ordinary table
 * rather than the key-value API, whose table Cloudflare's Data Studio may not
 * read.
 */
const TABLE = `CREATE TABLE IF NOT EXISTS account (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current TEXT,
  retired TEXT NOT NULL,
  banned INTEGER NOT NULL
)`;

const READ = 'SELECT current, retired, banned FROM account';

const WRITE = `INSERT INTO account (id, current, retired, banned)
  VALUES (1, ?, ?, ?)
  ON CONFLICT (id) DO UPDATE SET
    current = excluded.current,
    retired = excluded.retired,
    banned = excluded.banned`;

/**
 * One account's Durable Object, named by its A. Its SQL runs synchronously,
 * so reading the record and writing it back is never interleaved.
 */
export class AccountObject {
  readonly #state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.#state = state;
    state.storage.sql.exec(TABLE);
  }

  async fetch(request: Request): Promise<Response> {
    const op = ACCOUNT_OP.parse(await request.json());
    const { sql } = this.#state.storage;
    const [row] = sql.exec(READ).toArray();
    const record =
      row === undefined ? EMPTY_RECORD : recordOf(RECORD_ROW.parse(row));
    const after = answered(record, op);
    if (after.record !== record) {
      const { current, retired, banned } = rowOf(after.record);
      sql.exec(WRITE, current, retired, banned);
    }
    return Response.json(after.answer);
  }
}

/** Asks the `AccountObject`s of `namespace`, each found by its A. */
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
