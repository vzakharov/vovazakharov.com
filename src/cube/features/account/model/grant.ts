import type { z } from 'zod';

import type { Ending } from '@/kernel/shared/typings';

import {
  GOOGLE_PATH,
  googleGrantSchema,
  type googleRequestSchema,
} from '@/cube/shared/backend-protocol';

import { posted } from './backend';
import { DRIVE_SCOPE } from './google';

const REVOKE = 'https://oauth2.googleapis.com/revoke';

/** How long before a token ends it is held to have ended, in milliseconds. */
const MARGIN_MS = 60_000;

/** The player's Drive opened by `bearer`, till the moment `endsAt`. */
export type Pass = Ending & { bearer: string };

/**
 * What a sign-in ends in: the player's Drive open for an hour or so, and the
 * refresh token that opens it again, null where Google gave none.
 */
export type Grant = { pass: Pass; refresh: string | null };

/**
 * The cube has no way into the player's Drive until they sign in anew: Google
 * honours the refresh token no more, or the folder has gone to a new account.
 */
export class WithdrawnError extends Error {
  constructor() {
    super('Google no longer opens your Drive to the cube');
    this.name = 'WithdrawnError';
  }
}

/** What Google gives, through the Worker, for `asked`. */
export async function grantFor(
  asked: z.infer<typeof googleRequestSchema>,
): Promise<Grant> {
  const response = await posted(GOOGLE_PATH, asked, [401]);
  if (response.status === 401) throw new WithdrawnError();
  const {
    access_token: bearer,
    expires_in: seconds,
    refresh_token: refresh = null,
    scope,
  } = googleGrantSchema.parse(await response.json());
  if (!scope.split(' ').includes(DRIVE_SCOPE))
    throw new Error('The cube needs its folder in your Google Drive');
  return {
    pass: { bearer, endsAt: Date.now() + seconds * 1000 - MARGIN_MS },
    refresh,
  };
}

/**
 * Has Google take back all it ever let the cube do for this player, on every
 * device. A token Google already knows nothing of is as good as revoked.
 */
export async function revoke(token: string): Promise<void> {
  const response = await fetch(REVOKE, {
    method: 'POST',
    body: new URLSearchParams({ token }),
  });
  if (!response.ok && response.status !== 400)
    throw new Error(`Google answered ${response.status}`);
}
