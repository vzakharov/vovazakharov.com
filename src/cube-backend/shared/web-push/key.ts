import { base64url } from '@/cube/shared/backend-protocol';

/** What pushes are signed with: ES256, as push services have it. */
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGNATURE = { name: 'ECDSA', hash: 'SHA-256' } as const;

/** A key to sign pushes by: its public half as a browser is given it, in base64url, and the private one. */
export type PushKey = { publicKey: string; privateKey: JsonWebKey };

/** A key nobody has had before. */
export async function newPushKey(): Promise<PushKey> {
  const { subtle } = crypto;
  const made = await subtle.generateKey(CURVE, true, ['sign', 'verify']);
  const point = await subtle.exportKey('raw', made.publicKey);
  return {
    publicKey: base64url(new Uint8Array(point)),
    privateKey: await subtle.exportKey('jwk', made.privateKey),
  };
}

const inBase64url = (said: unknown): string =>
  base64url(new TextEncoder().encode(JSON.stringify(said)));

const HEADER = inBase64url({ typ: 'JWT', alg: 'ES256' });

/** Signs any `claims` as a JWT by `key`. */
export async function signerBy({ privateKey }: PushKey) {
  const key = await crypto.subtle.importKey('jwk', privateKey, CURVE, false, [
    'sign',
  ]);
  return async (claims: Readonly<Record<string, unknown>>): Promise<string> => {
    const body = `${HEADER}.${inBase64url(claims)}`;
    const bytes = new TextEncoder().encode(body);
    const signature = await crypto.subtle.sign(SIGNATURE, key, bytes);
    return `${body}.${base64url(new Uint8Array(signature))}`;
  };
}
