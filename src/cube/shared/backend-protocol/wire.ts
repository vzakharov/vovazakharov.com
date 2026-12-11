import { z } from 'zod';

/**
 * The cube's Web client in Google Cloud project `vovazakharov-cube`. Public by
 * design: the page sends it to Google when asking for a sign-in, and the
 * Worker checks that a token names it as its audience.
 */
export const GOOGLE_CLIENT_ID =
  '18246550828-o6nqegsrcase97uu6v1hmcb24ogim57n.apps.googleusercontent.com';

/** The issuers Google signs its ID tokens as. */
export const GOOGLE_ISSUERS = [
  'accounts.google.com',
  'https://accounts.google.com',
] as const;

/** 32 bytes in base64url, unpadded: the player's cube key and the IDs made from it. */
export const BYTES_32 = z.string().regex(/^[\w-]{43}$/);

/** What proves a Google account: the ID token Google hands back on sign-in. */
export const SIGNED = z.object({ idToken: z.string().min(1) });

/** `POST /session`: the Google account, and the cube key its Drive holds. */
export const SESSION_REQUEST = SIGNED.extend({ key: BYTES_32 });

/**
 * A session's answer: the player's public ID, and a token the Worker reads
 * back to know them until it expires.
 */
export const SESSION = z.object({ publicId: BYTES_32, session: z.string() });

/**
 * Why a cube key is turned away: the account holds another, this one was
 * retired by "Delete my data", or the account is banned.
 */
export const REFUSALS = ['other', 'retired', 'banned'] as const;

export const REFUSAL = z.object({ reason: z.enum(REFUSALS) });

export type Refusal = (typeof REFUSALS)[number];
