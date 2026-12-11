import type { z } from 'zod';

import {
  REFUSAL,
  type Refusal,
  SESSION,
  type SESSION_REQUEST,
} from '@/cube/shared/backend-protocol';

/** The cube's Worker: the deploy's, or `wrangler dev`'s on this machine. */
const CUBE_BACKEND =
  process.env.NEXT_PUBLIC_CUBE_BACKEND ?? 'http://localhost:8787';

/** The Worker's answer to `body` at `path`; throws on a failure, bar a `refusable` 403. */
async function posted(
  path: string,
  body: object,
  refusable: boolean,
): Promise<Response> {
  const response = await fetch(`${CUBE_BACKEND}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok && !(refusable && response.status === 403))
    throw new Error(`The cube’s server answered ${response.status}`);
  return response;
}

/**
 * The session the Worker opens for a Google account and its cube key, or why
 * it turns the key away.
 */
export async function opened(
  request: z.input<typeof SESSION_REQUEST>,
): Promise<z.infer<typeof SESSION> | Refusal> {
  const response = await posted('/session', request, true);
  const body: unknown = await response.json();
  return response.status === 403
    ? REFUSAL.parse(body).reason
    : SESSION.parse(body);
}

/** Retires the cube key the Google account `idToken` proves now holds. */
export async function forgotten(idToken: string): Promise<void> {
  await posted('/forget', { idToken }, false);
}
