import type {
  DurableObjectNamespace,
  DurableObjectState,
} from '@cloudflare/workers-types/index.ts';
import {
  drizzle,
  type DrizzleSqliteDODatabase,
} from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';

import { ACCOUNT_COMMAND, ANSWER, answered, type AskAccount } from './command';
import migrations from './migrations/migrations';
import { EMPTY_RECORD, RECORD } from './record';
import { account, ROW_ID } from './table';

/**
 * One account's Durable Object, named by its A. Its SQL runs synchronously,
 * so reading the record and writing it back is never interleaved; no request
 * reaches it before its table is migrated.
 */
export class Account {
  readonly #db: DrizzleSqliteDODatabase;
  /** Settles once the table is migrated; a failed migration fails each request. */
  readonly #migrated: Promise<void>;

  constructor(state: DurableObjectState) {
    this.#db = drizzle(state.storage);
    this.#migrated = state.blockConcurrencyWhile(async () =>
      migrate(this.#db, migrations),
    );
  }

  async fetch(request: Request): Promise<Response> {
    await this.#migrated;
    const command = ACCOUNT_COMMAND.parse(await request.json());
    const [row] = this.#db.select().from(account).all();
    const record = row === undefined ? EMPTY_RECORD : RECORD.parse(row);
    const after = answered(record, command);
    if (after.record !== record)
      this.#db
        .insert(account)
        .values({ id: ROW_ID, ...after.record })
        .onConflictDoUpdate({ target: account.id, set: after.record })
        .run();
    return Response.json(after.answer);
  }
}

/** Asks the `Account`s of `namespace`, each found by its A. */
export const durableAccounts =
  (namespace: DurableObjectNamespace): AskAccount =>
  async (address, command) => {
    const response = await namespace
      .getByName(address)
      .fetch('https://account/', {
        method: 'POST',
        body: JSON.stringify(command),
      });
    if (!response.ok)
      throw new Error(`The account answered ${response.status}`);
    return ANSWER.parse(await response.json());
  };
