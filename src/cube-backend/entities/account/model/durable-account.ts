import type {
  DurableObjectNamespace,
  DurableObjectState,
} from '@cloudflare/workers-types/index.ts';
import {
  drizzle,
  type DrizzleSqliteDODatabase,
} from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';

import { pick } from '@/kernel/shared/lib/collections';

import { logger, rayHeaders, rayOf } from '@/backend/shared/log';

import {
  accountCommandSchema,
  answered,
  answerSchema,
  type AskAccount,
} from './command';
import migrations from './migrations/migrations';
import { EMPTY_RECORD, recordSchema } from './record';
import { account, ROW_ID } from './table';

/** Every account object's logger, which names no account. */
const LOG = logger(console, { object: 'account' });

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
    const command = accountCommandSchema.parse(await request.json());
    const [row] = this.#db.select().from(account).all();
    const record = row === undefined ? EMPTY_RECORD : recordSchema.parse(row);
    const after = answered(record, command);
    const changed = after.record !== record;
    if (changed)
      this.#db
        .insert(account)
        .values({ id: ROW_ID, ...after.record })
        .onConflictDoUpdate({ target: account.id, set: after.record })
        .run();
    LOG.info('commanded', {
      ray: rayOf(request),
      ...pick(command, 'command'),
      ...pick(after.answer, 'refusal'),
      changed,
    });
    return Response.json(after.answer);
  }
}

/**
 * Asks the `Account`s of `namespace`, each found by its A, on behalf of the
 * request Cloudflare gave `ray`, under which they log.
 */
export const durableAccounts =
  (namespace: DurableObjectNamespace, ray: string | null): AskAccount =>
  async (address, command) => {
    const response = await namespace
      .getByName(address)
      .fetch('https://account/', {
        method: 'POST',
        headers: rayHeaders(ray),
        body: JSON.stringify(command),
      });
    if (!response.ok)
      throw new Error(`The account answered ${response.status}`);
    return answerSchema.parse(await response.json());
  };
