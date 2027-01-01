import { z } from 'zod';

/**
 * The cube's Web client in Google Cloud project `vovazakharov-cube`. Public by
 * design: the page sends it to Google when asking for a sign-in, and the
 * Worker checks that Google issued a token to it.
 */
export const GOOGLE_CLIENT_ID =
  '18246550828-o6nqegsrcase97uu6v1hmcb24ogim57n.apps.googleusercontent.com';

/**
 * Where Google's window comes back to. Google sends it nowhere it was not
 * told of: every host serving the cube has this path among the redirect URIs
 * of the cube's OAuth client.
 */
export const SIGNED_IN_PATH = '/cube/signed-in';

/** The number of what a page asks over the socket, which its answer carries back. */
export const numberedSchema = z.object({ ask: z.number().int().nonnegative() });

/** Each of the union `Each` before it is numbered, its number being its `Key`. */
export type Unnumbered<Each, Key extends PropertyKey> = Each extends unknown
  ? Omit<Each, Key>
  : never;

/** 32 bytes in base64url, unpadded: the player's cube key and the IDs made from it. */
export const bytes32Schema = z.string().regex(/^[\w-]{43}$/);

/**
 * What proves a Google account: the Drive token Google hands back on sign-in,
 * which the Worker asks Google whose it is.
 */
const signedSchema = z.object({ token: z.string().min(1) });

export const FORGET_PATH = '/forget';

/**
 * `POST /forget`: the Google account, and the session of the player whose data
 * is deleted, where the page has one; answered with an `erasureSchema`, or a
 * `refusalSchema` and a 403.
 */
export const forgetRequestSchema = signedSchema.extend({
  session: z.string().optional(),
});

/**
 * What came of a deletion: whether the account has been begun anew since the
 * deleted player's key was retired, the key in its Drive being another's.
 */
export const erasureSchema = z.object({ isBegunAnew: z.boolean() });

export type Erasure = z.infer<typeof erasureSchema>;

export const SESSION_PATH = '/session';

/**
 * `POST /session`: the Google account, and the cube key its Drive holds,
 * answered with a `sessionSchema`, or a `refusalSchema` and a 403.
 */
export const sessionRequestSchema = signedSchema.extend({ key: bytes32Schema });

/** Where the page has Google's tokens made, which takes the client's secret. */
export const GOOGLE_PATH = '/google';

/**
 * `POST /google`: the code Google's window came back with and the verifier of
 * its PKCE challenge, or the refresh token an earlier one was answered with.
 */
export const googleRequestSchema = z.union([
  z.strictObject({ code: z.string().min(1), verifier: bytes32Schema }),
  z.strictObject({ refresh: z.string().min(1) }),
]);

/**
 * What Google answers either with, passed on as it is; the refresh token comes
 * for a code alone.
 */
export const googleGrantSchema = z.object({
  access_token: z.string().min(1),
  /** How many seconds the access token is good for. */
  expires_in: z.number(),
  scope: z.string(),
  refresh_token: z.string().min(1).optional(),
});

/**
 * A session's answer: the player's public ID, and a token the Worker reads
 * back to know them until it expires.
 */
export const sessionSchema = z.object({
  publicId: bytes32Schema,
  session: z.string(),
});

/**
 * Why a cube key, or a session opened with it, is turned away: the account
 * holds another, this one was retired by "Delete my data", or the account is
 * banned.
 */
export const REFUSALS = ['other', 'retired', 'banned'] as const;

export const refusalSchema = z.object({ reason: z.enum(REFUSALS) });

export type Refusal = (typeof REFUSALS)[number];
