import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pack, unpack } from './packed';

describe('pack', () => {
  it('gives back what it packed', async () => {
    const value = {
      seen: [{ world: 'ab', n: 3, x: '-12', y: '7', what: 'room' }],
    };
    assert.deepEqual(await unpack(await pack(value)), value);
  });

  it('packs to one line of base64, whatever the text holds', async () => {
    const packed = await pack({ quote: `'"\n✓` });
    assert.match(packed, /^[A-Za-z0-9+/]+=*$/u);
  });

  it('takes a paste with spaces and a newline around it', async () => {
    const packed = await pack([1, 2]);
    assert.deepEqual(await unpack(`  ${packed}\n`), [1, 2]);
  });

  it('throws on a line it did not make', async () => {
    await assert.rejects(unpack('not packed'));
    await assert.rejects(unpack(btoa('plain text')));
  });
});
