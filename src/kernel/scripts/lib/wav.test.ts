import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wavOf } from './wav';

const RATE = 8000;

describe('wavOf', () => {
  it('writes a header that says how long it is, and sixteen bits a sample', () => {
    const wav = wavOf([Float32Array.of(0, 1, -1, 2)], RATE);
    assert.equal(wav.length, 44 + 8);
    assert.equal(wav.toString('latin1', 0, 4), 'RIFF');
    assert.equal(wav.readUInt32LE(4), wav.length - 8);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), RATE);
    assert.equal(wav.readUInt32LE(28), RATE * 2);
    assert.equal(wav.readUInt32LE(40), 8);
    const heard = [0, 1, 2, 3].map((n) => wav.readInt16LE(44 + n * 2));
    assert.deepEqual(heard, [0, 32_767, -32_767, 32_767]);
  });

  it('lays two channels sample by sample, the left first', () => {
    const wav = wavOf([Float32Array.of(1, 0), Float32Array.of(0, -1)], RATE);
    assert.equal(wav.readUInt16LE(22), 2);
    assert.equal(wav.readUInt32LE(28), RATE * 4);
    assert.equal(wav.readUInt16LE(32), 4);
    const heard = [0, 1, 2, 3].map((n) => wav.readInt16LE(44 + n * 2));
    assert.deepEqual(heard, [32_767, 0, 0, -32_767]);
  });
});
