/**
 * Run before a worker of a page of no origin, as an Artifact is. A browser
 * keeps its digests from such a worker, though not from the page, and the maze
 * is sealed with them.
 */
import { sha256 } from './sha256';

const standIn: Pick<SubtleCrypto, 'digest'> = {
  digest: async (algorithm, data) => {
    if (algorithm !== 'SHA-256') throw new Error('No digest but SHA-256 here');
    const bytes = ArrayBuffer.isView(data)
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : new Uint8Array(data);
    return Promise.try(sha256, bytes);
  },
};

if (!isSecureContext)
  Object.defineProperty(crypto, 'subtle', { value: standIn });
