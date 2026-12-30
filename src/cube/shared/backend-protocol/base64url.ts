/** `bytes` in base64url, unpadded: how bytes cross the wire either way. */
export function base64url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(
    '',
  );
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** 32 random bytes in base64url, as `bytes32Schema` reads them. */
export const random32 = (): string =>
  base64url(crypto.getRandomValues(new Uint8Array(32)));

/** The bytes unpadded base64url `text` spells; throws on anything else. */
export function base64urlBytes(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[\w-]*$/.test(text)) throw new Error('Not base64url');
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
}

/** SHA-256 of `bytes`, in base64url. */
export async function digest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return base64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  );
}
