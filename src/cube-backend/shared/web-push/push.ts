import { HOUR_MS } from '@/cube/shared/lib/clock';

import { type PushKey, signerBy } from './key';
import { isPushService } from './services';

/** Whom a push service may turn to about what it is sent. */
const CONTACT = 'https://vovazakharov.com';

/** How long a push service is told a signature is good for; a day is the most it may be. */
const SIGNED_FOR = 12 * HOUR_MS;

/** How long the same one is sent again: a push service may take one made anew more than once an hour for an attack. */
const REUSED_FOR = 6 * HOUR_MS;

/** What came of a push: its service has it, or no browser answers to its address any more. */
export type Pushed = 'sent' | 'gone';

/** What a push service answers about an address that is no more. */
const GONE = new Set([404, 410]);

/**
 * Sends browsers pushes signed by `key`, each with nothing in it but that it
 * came, for its service to keep for as many `seconds` as the browser is away.
 * No error names an address.
 */
export async function pusherBy(key: PushKey, clock: () => number) {
  const sign = await signerBy(key);
  const signatures = new Map<string, { at: number; token: Promise<string> }>();

  const tokenFor = async (audience: string): Promise<string> => {
    const now = clock();
    const held = signatures.get(audience);
    if (held !== undefined && now - held.at < REUSED_FOR) return held.token;
    const exp = Math.floor((now + SIGNED_FOR) / 1000);
    const token = sign({ aud: audience, exp, sub: CONTACT });
    signatures.set(audience, { at: now, token });
    return token;
  };

  return async (endpoint: string, seconds: number): Promise<Pushed> => {
    if (!isPushService(endpoint)) throw new Error('Not a push service');
    const token = await tokenFor(new URL(endpoint).origin);
    const { ok, status } = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${token}, k=${key.publicKey}`,
        TTL: String(seconds),
        Urgency: 'high',
      },
      // Empty rather than left out, so that its length is said.
      body: new Uint8Array(),
      redirect: 'manual',
    });
    if (GONE.has(status)) return 'gone';
    if (!ok) throw new Error(`A push service answered ${status}`);
    return 'sent';
  };
}
