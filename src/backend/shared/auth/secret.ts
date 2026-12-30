import { z } from 'zod';

import type { WithHeaders } from '../http';

/** A secret as a deploy put it: one long enough that nobody guesses it. */
export const secretSchema = z.string().min(32);

const encoder = new TextEncoder();

/**
 * Whether `given` is `secret`, in a time that says nothing of where the two
 * part. A secret that is missing or shorter than `secretSchema` allows matches
 * nothing, so a Worker deployed without one stays shut.
 *
 * Synchronous, unlike WebCrypto's digests: a Durable Object checks a secret
 * between reading its state and acting on it, and an `await` there would let
 * another request in.
 */
export function opens(given: string, secret: string | undefined): boolean {
  const checked = secretSchema.safeParse(secret);
  if (!checked.success) return false;
  const offered = encoder.encode(given);
  const expected = encoder.encode(checked.data);
  let difference = offered.length ^ expected.length;
  for (const [index, byte] of expected.entries())
    difference |= byte ^ (offered[index] ?? 0);
  return difference === 0;
}

const BEARER = 'Bearer ';

/** The bearer token `request` carries; empty, which opens nothing, when it carries none. */
export function bearerOf(request: WithHeaders): string {
  const header = request.headers.get('Authorization') ?? '';
  return header.startsWith(BEARER) ? header.slice(BEARER.length) : '';
}
