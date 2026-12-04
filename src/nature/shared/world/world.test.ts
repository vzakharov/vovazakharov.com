import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wgsl } from '@/gpu/shared/shader';

import { SUN_SHADOW } from './sun-shadow.shader.generated';
import { supplies, worldSource } from './world';

describe('worldSource', () => {
  const caller = wgsl('test/caller', 'fn caller() {}', SUN_SHADOW);
  const own = wgsl('test/own', 'fn own() {}');
  const supply = supplies(SUN_SHADOW, 'fn sunShadow() { own(); }', own);

  it("puts the world's supply where the slot stood, after its needs", () => {
    const source = worldSource([caller], [supply]);
    assert.ok(!source.includes(SUN_SHADOW.listing.trim()));
    const order = ['fn own', 'fn sunShadow', 'fn caller'].map((text) =>
      source.indexOf(text),
    );
    assert.deepEqual(
      order,
      order.toSorted((a, b) => a - b),
    );
    assert.ok(order.every((at) => at >= 0));
  });

  it('refuses a slot reached that the world leaves empty', () => {
    assert.throws(() => worldSource([caller], []), /Nothing supplies/);
    assert.equal(worldSource([own], []), 'fn own() {}');
  });

  it('refuses a supply that needs what reaches its own slot', () => {
    const looped = supplies(SUN_SHADOW, 'fn sunShadow() {}', caller);
    assert.throws(() => worldSource([caller], [looped]), /needs a slot/);
  });
});
