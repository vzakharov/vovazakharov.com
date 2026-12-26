import { z } from 'zod';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';

/** Google's answer to what an access token is: for which client. */
const TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

/**
 * Drive's answer to whose Drive a token opens. A token granted the Drive
 * folder alone names no account at `TOKEN_INFO_URL`, so the account comes
 * from here, by the one field asked for.
 */
const DRIVE_ABOUT_URL =
  'https://www.googleapis.com/drive/v3/about?fields=user(permissionId)';

const tokenInfoSchema = z.object({ aud: z.string() });

const driveAboutSchema = z.object({
  user: z.object({ permissionId: z.string().min(1) }),
});

/** A token Google does not vouch for as the cube's: the caller's fault. */
export class UnverifiedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnverifiedError';
  }
}

/** `response`'s body by `schema`, a 4xx being the token's fault. */
async function answerOf<T>(
  response: Response,
  schema: z.ZodType<T>,
  asked: string,
): Promise<T> {
  if (response.status >= 400 && response.status < 500)
    throw new UnverifiedError('Google does not know this token');
  if (!response.ok) throw new Error(`${asked} answered ${response.status}`);
  const body = schema.safeParse(await response.json());
  if (!body.success) throw new Error(`${asked} answered nonsense`);
  return body.data;
}

/**
 * The ID of the Google account an access token belongs to, once Google says
 * the token is live and was issued to the cube; throws `UnverifiedError`
 * otherwise.
 */
export async function verifiedGoogleId(token: string): Promise<string> {
  const [info, about] = await Promise.all([
    fetch(`${TOKEN_INFO_URL}?${new URLSearchParams({ access_token: token })}`),
    fetch(DRIVE_ABOUT_URL, { headers: { Authorization: `Bearer ${token}` } }),
  ]);
  const { aud } = await answerOf(info, tokenInfoSchema, 'Google’s token check');
  if (aud !== GOOGLE_CLIENT_ID)
    throw new UnverifiedError('The token was issued to another app');
  return (await answerOf(about, driveAboutSchema, 'Google Drive')).user
    .permissionId;
}
