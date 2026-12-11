const encoder = new TextEncoder();

/** `bytes` in base64url, unpadded. */
export function base64url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(
    '',
  );
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** The bytes unpadded base64url `text` spells; throws on anything else. */
export function bytesOf(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[\w-]*$/.test(text)) throw new Error('Not base64url');
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
}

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

/**
 * HMAC-SHA-256 under `secret` of `label` and `parts`, in base64url: every ID
 * and token the Worker makes, told apart by its label.
 */
export async function keyed(
  secret: string,
  label: string,
  ...parts: Array<string | Uint8Array>
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, framed([label, ...parts]));
  return base64url(new Uint8Array(mac));
}

/** SHA-256 of `bytes`, in base64url. */
export async function digest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return base64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  );
}
