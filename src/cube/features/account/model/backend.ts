import type { z } from 'zod';

import {
  CUBE_BACKEND,
  erasureSchema,
  FORGET_PATH,
  type forgetRequestSchema,
  type Refusal,
  refusalSchema,
  SESSION_PATH,
  type sessionRequestSchema,
  sessionSchema,
} from '@/cube/shared/backend-protocol';

/** The Worker's answer to `body` at `path`; throws on a failure, bar one `allowed` for the caller to read. */
export async function posted(
  path: string,
  body: object,
  allowed: readonly number[] = [],
): Promise<Response> {
  const response = await fetch(`${CUBE_BACKEND}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok && !allowed.includes(response.status))
    throw new Error(`The cube’s server answered ${response.status}`);
  return response;
}

/**
 * The session the Worker opens for a Google account and its cube key, or why
 * it turns the key away.
 */
export async function opened(
  request: z.input<typeof sessionRequestSchema>,
): Promise<z.infer<typeof sessionSchema> | Refusal> {
  const response = await posted(SESSION_PATH, request, [403]);
  const body: unknown = await response.json();
  return response.status === 403
    ? refusalSchema.parse(body).reason
    : sessionSchema.parse(body);
}

/**
 * Retires the cube key that `session` was opened with, or, with none, the one
 * held by the Google account `token` proves, and has the world forget the
 * player of `session`. Null, and nothing done, where that player is not that
 * account's.
 */
export async function forgotten(
  request: z.input<typeof forgetRequestSchema>,
): Promise<z.infer<typeof erasureSchema> | null> {
  const allowed = request.session === undefined ? [] : [403];
  const response = await posted(FORGET_PATH, request, allowed);
  return response.ok ? erasureSchema.parse(await response.json()) : null;
}
