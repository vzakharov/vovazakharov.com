import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  GOOGLE_CLIENT_ID,
  GOOGLE_GRANT,
  type GOOGLE_REQUEST,
} from '@/cube/shared/backend-protocol';

import { UnverifiedError } from './verified';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';

/** Why Google gives no tokens: one word of its own, safe to log. */
const DENIED = z.object({ error: z.string().regex(/^[_a-z]+$/) });

/** Google's word for a code or a refresh token it no longer honours. */
const WITHDRAWN = 'invalid_grant';

/**
 * Google's tokens for `asked`, a code its window brought back to
 * `redirectUri` or a refresh token, the cube proving itself by `secret`.
 * Throws `UnverifiedError` where Google honours it no more. No error names
 * a token or a code.
 */
export async function granted(
  asked: z.infer<typeof GOOGLE_REQUEST>,
  secret: string,
  redirectUri: string,
): Promise<z.infer<typeof GOOGLE_GRANT>> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: secret,
      ...('refresh' in asked
        ? { grant_type: 'refresh_token', refresh_token: asked.refresh }
        : {
            grant_type: 'authorization_code',
            ...pick(asked, 'code'),
            code_verifier: asked.verifier,
            redirect_uri: redirectUri,
          }),
    }),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const why = DENIED.safeParse(body).data?.error ?? 'nothing it explains';
    if (why === WITHDRAWN)
      throw new UnverifiedError('Google no longer honours this grant');
    throw new Error(
      `Google’s token endpoint answered ${response.status}: ${why}`,
    );
  }
  const grant = GOOGLE_GRANT.safeParse(body);
  if (!grant.success)
    throw new Error('Google’s token endpoint answered nonsense');
  return grant.data;
}
