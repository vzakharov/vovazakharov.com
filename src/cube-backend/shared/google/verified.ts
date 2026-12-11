import { z } from 'zod';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

/** Google's answer to what an access token is: whose, and for which client. */
const TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

/** The fields of Google's answer the Worker reads. */
const TOKEN_INFO = z.object({
  aud: z.string(),
  sub: z.string().min(1).optional(),
});

/** A token Google does not vouch for as the cube's: the caller's fault. */
export class UnverifiedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnverifiedError';
  }
}

/**
 * The Google account an access token belongs to, once Google says the token
 * is live and was issued to the cube; throws `UnverifiedError` otherwise.
 */
export async function verifiedSub(token: string): Promise<string> {
  const response = await fetch(
    `${TOKEN_INFO_URL}?${new URLSearchParams({ access_token: token })}`,
  );
  if (response.status >= 400 && response.status < 500)
    throw new UnverifiedError('Google does not know this token');
  if (!response.ok)
    throw new Error(`Google’s token check answered ${response.status}`);
  const info = TOKEN_INFO.safeParse(await response.json());
  if (!info.success) throw new Error('Google’s token check answered nonsense');
  if (info.data.aud !== GOOGLE_CLIENT_ID)
    throw new UnverifiedError('The token was issued to another app');
  if (info.data.sub === undefined)
    throw new Error('Google’s token check named no account');
  return info.data.sub;
}
