import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { crc32, inflateSync } from 'node:zlib';

import { pngOf } from './png';

describe('pngOf', () => {
  it('frames three chunks, each checked, and puts a filter before every row', () => {
    const png = pngOf({
      width: 2,
      height: 2,
      rgb: Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12),
    });
    const chunks = new Map<string, Buffer>();
    for (let at = 8; at < png.length; ) {
      const long = png.readUInt32BE(at);
      const body = png.subarray(at + 4, at + 8 + long);
      assert.equal(png.readUInt32BE(at + 8 + long), crc32(body));
      chunks.set(body.toString('latin1', 0, 4), body.subarray(4));
      at += long + 12;
    }
    assert.deepEqual([...chunks.keys()], ['IHDR', 'IDAT', 'IEND']);
    assert.deepEqual(
      [...(chunks.get('IHDR') ?? [])],
      [0, 0, 0, 2, 0, 0, 0, 2, 8, 2, 0, 0, 0],
    );
    assert.deepEqual(
      [...inflateSync(chunks.get('IDAT') ?? Buffer.alloc(0))],
      [0, 1, 2, 3, 4, 5, 6, 0, 7, 8, 9, 10, 11, 12],
    );
  });
});
