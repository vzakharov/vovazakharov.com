import { z } from 'zod';

import { base64url, base64urlBytes } from '@/cube/shared/backend-protocol';

import { isKeyed, keyed } from './keyed';

/** When a token stops being good, in milliseconds since the epoch, beside its claims. */
const expiringSchema = z.object({ exp: z.number() });

/**
 * A token saying `claims` until `until`: them in base64url JSON and their HMAC
 * under `secret`, so only who has it can make one, and one made for a `label`
 * is none for another.
 */
export async function signed(
  secret: string,
  label: string,
  claims: Readonly<Record<string, unknown>>,
  until: Date,
): Promise<string> {
  const said = { ...claims, exp: until.getTime() };
  const body = base64url(new TextEncoder().encode(JSON.stringify(said)));
  return `${body}.${await keyed(secret, label, body)}`;
}

/**
 * The claims of `token`, `exp` left out, or null where it has expired by `now`
 * or is none that `signed` made under `secret` for `label`.
 */
export async function claimsIn(
  secret: string,
  label: string,
  token: string,
  now: Date,
): Promise<unknown> {
  const [, body, mac] = /^([\w-]+)\.([\w-]{43})$/.exec(token) ?? [];
  if (body === undefined || mac === undefined) return null;
  if (!(await isKeyed(mac, secret, label, body))) return null;
  const text = new TextDecoder().decode(base64urlBytes(body));
  const { exp, ...claims } = expiringSchema.loose().parse(JSON.parse(text));
  return exp <= now.getTime() ? null : claims;
}
