/**
 * `value` as JSON, gzipped and in base64: one line of letters, digits and
 * `+/=`, which survives a paste between quotes in any browser's console.
 */
export async function pack(value: unknown): Promise<string> {
  const zipped = new Blob([JSON.stringify(value)])
    .stream()
    .pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(zipped).arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary);
}

/** What `pack` packed, unchecked; throws on a line it did not make. */
export async function unpack(packed: string): Promise<unknown> {
  try {
    // `atob` gives one character a byte, each a single code unit.
    const bytes = Uint8Array.from(atob(packed.trim()), (char) => {
      const byte = char.codePointAt(0);
      if (byte === undefined) throw new Error('An empty character in base64');
      return byte;
    });
    const json = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    const value: unknown = JSON.parse(await new Response(json).text());
    return value;
  } catch (error) {
    // A broken gzip stream surfaces as the browser's "Failed to fetch".
    throw new Error('Not a line `pack` made: copy it whole and try again', {
      cause: error instanceof Error ? error : new Error(String(error)),
    });
  }
}
