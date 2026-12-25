import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { compile, complete } from '../../grammar';
import { ANCESTORS } from '../config/ancestors';
import { nearestTo } from './nearest';

const KNOWN = Object.entries(ANCESTORS);

describe('a known game', () => {
  it('is its own nearest, and no other is the same', () => {
    for (const [name, genome] of KNOWN) {
      assert.deepEqual(nearestTo(genome), { name, likeness: 1 });
    }
  });

  it('is one the grammar has just as it is', () => {
    for (const [name, genome] of KNOWN) {
      const rolls = rollsOf('1');
      assert.deepEqual(complete(genome, rolls), genome, name);
      assert.notEqual(compile(genome, rolls), null, name);
    }
  });
});

describe('nearestTo', () => {
  it('has what is a gene off known for what it is all but', () => {
    const [[name, genome] = assert.fail()] = KNOWN;
    const kin = nearestTo({ ...genome, twists: [...genome.twists, 'dark'] });
    assert.equal(kin.name, name);
    assert.ok(kin.likeness > 0.7 && kin.likeness < 1);
  });
});
