import { errors, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';

import {
  base64urlBytes,
  SESSION_REQUEST,
  SIGNED,
} from '@/cube/shared/backend-protocol';

import { digest, keyed } from '@/cube-backend/shared/crypto';
import { verifiedSub } from '@/cube-backend/shared/google';
import type { AskAccount } from '@/cube-backend/entities/account';

import { sealed } from './sealed';

/** What answering a request reads beyond the request itself. */
export type Answering = {
  /** S, the key every ID and token is made under. */
  secret: string;
  /** Google's signing keys. */
  keys: JWTVerifyGetKey;
  ask: AskAccount;
  now: Date;
};

/** The pages that may call the Worker from a browser. */
const ORIGINS = new Set([
  'https://vovazakharov.com',
  'https://preview.vovazakharov.com',
  'https://preview2.vovazakharov.com',
  'http://localhost:3000',
]);

/** The CORS headers that let `request`'s page read the answer, if it may. */
function corsOf(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (origin === null || !ORIGINS.has(origin)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

/** The account record's address, A = HMAC(S, "account" ‖ sub). */
const addressOf = async (secret: string, sub: string): Promise<string> =>
  keyed(secret, 'account', sub);

/**
 * `POST /session`: admits the cube key at the Google account's record, and
 * answers with the public ID HMAC(S, "id" ‖ sub ‖ key) and a session.
 */
async function session(body: unknown, context: Answering): Promise<Response> {
  const { idToken, key } = SESSION_REQUEST.parse(body);
  const sub = await verifiedSub(idToken, context.keys, context.now);
  const bytes = base64urlBytes(key);
  const { refusal } = await context.ask(await addressOf(context.secret, sub), {
    op: 'admit',
    hash: await digest(bytes),
  });
  if (refusal !== null)
    return Response.json({ reason: refusal }, { status: 403 });
  const publicId = await keyed(context.secret, 'id', sub, bytes);
  return Response.json({
    publicId,
    session: await sealed(context.secret, publicId, context.now),
  });
}

/**
 * `POST /forget`: retires the key the Google account's record holds. The
 * token alone authorises it, so a player whose key is gone can start over.
 */
async function forget(body: unknown, context: Answering): Promise<Response> {
  const { idToken } = SIGNED.parse(body);
  const sub = await verifiedSub(idToken, context.keys, context.now);
  await context.ask(await addressOf(context.secret, sub), { op: 'retire' });
  return new Response(null, { status: 204 });
}

const ROUTES: Record<
  string,
  (body: unknown, context: Answering) => Promise<Response>
> = {
  '/session': session,
  '/forget': forget,
};

/**
 * The status answering a failure that is the caller's fault: a body that
 * does not parse, or a token that does not verify. Null for the Worker's
 * own, which go on up to the runtime's log and its 500.
 */
function callerStatusOf(error: unknown): number | null {
  if (error instanceof z.ZodError || error instanceof SyntaxError) return 400;
  if (error instanceof errors.JOSEError) return 401;
  return null;
}

/** The Worker's answer to `request`, readable by the pages it serves. */
export async function answer(
  request: Request,
  context: Answering,
): Promise<Response> {
  const cors = corsOf(request);
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  const route = ROUTES[new URL(request.url).pathname];
  if (route === undefined || request.method !== 'POST') {
    return Response.json(
      { error: 'Not found' },
      { status: 404, headers: cors },
    );
  }
  try {
    const response = await route(await request.json(), context);
    for (const [name, value] of Object.entries(cors))
      response.headers.set(name, value);
    return response;
  } catch (error) {
    const status = callerStatusOf(error);
    if (status === null || !(error instanceof Error)) throw error;
    return Response.json({ error: error.message }, { status, headers: cors });
  }
}
