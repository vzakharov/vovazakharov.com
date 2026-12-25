import { base64url, base64urlBytes } from '@/cube/shared/backend-protocol';

const encoder = new TextEncoder();

/**
 * `parts`, each behind its length as four big-endian bytes, so no two lists
 * of parts frame to the same bytes.
 */
function framed(
  parts: ReadonlyArray<string | Uint8Array>,
): Uint8Array<ArrayBuffer> {
  const raw = parts.map((part) =>
    typeof part === 'string' ? encoder.encode(part) : part,
  );
  const out = new Uint8Array(
    raw.reduce((sum, part) => sum + 4 + part.length, 0),
  );
  const view = new DataView(out.buffer);
  let at = 0;
  for (const part of raw) {
    view.setUint32(at, part.length);
    out.set(part, at + 4);
    at += 4 + part.length;
  }
  return out;
}

const keyFor = async (
  use: 'sign' | 'verify',
  secret: string,
): Promise<CryptoKey> =>
  crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [use],
  );

/**
 * HMAC-SHA-256 under `secret` of `label` and `parts`, in base64url: every ID
 * and token the Worker makes, told apart by its label.
 */
export async function keyed(
  secret: string,
  label: string,
  ...parts: Array<string | Uint8Array>
): Promise<string> {
  const key = await keyFor('sign', secret);
  const mac = await crypto.subtle.sign('HMAC', key, framed([label, ...parts]));
  return base64url(new Uint8Array(mac));
}

/**
 * Whether `mac` is what `keyed` makes of the rest, compared in constant time,
 * so that how long a refusal takes says nothing of the right one. Throws where
 * `mac` is not base64url.
 */
export async function isKeyed(
  mac: string,
  secret: string,
  label: string,
  ...parts: Array<string | Uint8Array>
): Promise<boolean> {
  const key = await keyFor('verify', secret);
  return crypto.subtle.verify(
    'HMAC',
    key,
    base64urlBytes(mac),
    framed([label, ...parts]),
  );
}

/** SHA-256 of `bytes`, in base64url. */
export async function digest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return base64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  );
}
