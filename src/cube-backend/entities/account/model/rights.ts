import {
  base64urlBytes,
  digest,
  type Refusal,
} from '@/cube/shared/backend-protocol';

import { keyed } from '@/cube-backend/shared/crypto';
import { UnverifiedError } from '@/cube-backend/shared/google';
import {
  type Bearer,
  markOf,
  opened,
  type Serving,
} from '@/cube-backend/shared/session';

import type { AskAccount } from './command';

/** What deciding for an account's holder takes. */
export type WithAccounts = Serving & { ask: AskAccount };

/** The account record's address, A = HMAC(S, "account" ‖ googleId). */
const addressOf = async (secret: string, googleId: string): Promise<string> =>
  keyed(secret, 'account', googleId);

/**
 * Whom the holder of `googleId` is with the cube key `key`, once their record
 * admits it, or why it does not. The public ID is
 * HMAC(S, "id" ‖ googleId ‖ key), under which the ledger keeps all that is
 * theirs, so one made otherwise is a stranger to it.
 */
export async function admitted(
  { ask, secret }: WithAccounts,
  googleId: string,
  key: string,
): Promise<Refusal | Bearer> {
  const bytes = base64urlBytes(key);
  const hash = await digest(bytes);
  const address = await addressOf(secret, googleId);
  const { refusal } = await ask(address, { command: 'admit', hash });
  if (refusal !== null) return refusal;
  return {
    publicId: await keyed(secret, 'id', googleId, bytes),
    mark: await markOf(secret, hash),
  };
}

/**
 * Retires the key the record of `googleId` holds, and answers with what the
 * world is to forget: the marks of every key the record ever held, and the
 * player whose `session` it is. A session opened with no key of that account's
 * is refused before anything is retired: its player picked another account in
 * Google's window. One no longer good throws `UnverifiedError`, rather than
 * passing for none. With none, as for a player whose key is gone, the Google
 * account alone is enough, and nobody can say what in the world was theirs.
 */
export async function retired(
  { ask, secret }: WithAccounts,
  googleId: string,
  session: string | undefined,
  now: Date,
): Promise<Refusal | { marks: string[]; account: string | null }> {
  const bearer =
    session === undefined ? null : await opened(secret, session, now);
  if (session !== undefined && bearer === null)
    throw new UnverifiedError('The session is good no more');
  const address = await addressOf(secret, googleId);
  const marksAfter = async (command: 'keys' | 'retire'): Promise<string[]> => {
    const { keys } = await ask(address, { command });
    return Promise.all(keys.map(async (hash) => markOf(secret, hash)));
  };
  if (bearer !== null && !(await marksAfter('keys')).includes(bearer.mark))
    return 'other';
  return {
    marks: await marksAfter('retire'),
    account: bearer?.publicId ?? null,
  };
}
