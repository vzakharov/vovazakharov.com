import type { z } from 'zod';

import {
  base64urlBytes,
  digest,
  type erasureSchema,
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
 * Who the holder of `googleId` is with the cube key `key`, once their record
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

/** What a deletion leaves of the account. */
type Retired = z.infer<typeof erasureSchema> & {
  /** The marks of every key the record has retired. */
  marks: string[];
};

/**
 * Retires the key that `session` was opened with, and no other: an account
 * begun anew since holds the key of another player, which stays. A session
 * opened with no key of that account's is refused before anything is retired:
 * its player picked another account in Google's window. One no longer good
 * throws rather than pass for none: with none, as for a player whose key is
 * gone, the Google account alone is enough to retire the key it holds, and
 * nobody can say what in the world was theirs.
 */
export async function retired(
  { ask, secret }: WithAccounts,
  googleId: string,
  session: string | undefined,
  now: Date,
): Promise<Refusal | (Retired & { account: string | null })> {
  const address = await addressOf(secret, googleId);
  const marksOf = async (hashes: readonly string[]): Promise<string[]> =>
    Promise.all(hashes.map(async (hash) => markOf(secret, hash)));
  const ended = async (hash?: string): Promise<Retired> => {
    const after = await ask(address, { command: 'retire', hash });
    return {
      marks: await marksOf(after.retired),
      isBegunAnew: after.current !== null,
    };
  };
  if (session === undefined) return { ...(await ended()), account: null };
  const bearer = await opened(secret, session, now);
  if (bearer === null) throw new UnverifiedError('The session is good no more');
  const held = await ask(address, { command: 'keys' });
  const hashes = [held.current, ...held.retired].filter(
    (hash) => hash !== null,
  );
  const hash = hashes[(await marksOf(hashes)).indexOf(bearer.mark)];
  if (hash === undefined) return 'other';
  return { ...(await ended(hash)), account: bearer.publicId };
}
