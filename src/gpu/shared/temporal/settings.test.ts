import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

<<<<<<< HEAD:src/gpu/shared/temporal/settings.test.ts
import { drowsiness, installConsole } from './settings';
=======
import { drowsiness } from './drowsy-settings';
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-settings.test.ts

describe('drowsiness', () => {
  it('starts drowsy, at a ninth of the pixels and the drowsiness given', () => {
    assert.deepEqual(drowsiness(0).settings(), {
      drowsy: true,
      share: 3,
      drowsiness: 0,
      vignette: 0.35,
      slowdown: 1,
    });
  });

  it('throws on a starting drowsiness outside 0..1', () => {
    assert.throws(() => drowsiness(1.5), /drowsiness/);
  });

  it('takes a valid value and returns every setting', () => {
    const { console: knobs, settings } = drowsiness(1);
    assert.equal(knobs.setShare(2).share, 2);
    assert.equal(knobs.setDrowsy(true).drowsy, true);
    assert.equal(knobs.setSlowdown(2.5).slowdown, 2.5);
    assert.deepEqual(knobs.settings(), settings());
    assert.equal(settings().share, 2);
  });

  it("throws on a bad value with the schema's words, keeping the old one", () => {
    const { console: knobs, settings } = drowsiness(1);
    assert.throws(() => knobs.setShare(5), /share/);
    assert.throws(() => knobs.setDrowsiness(1.5), /drowsiness/);
    assert.throws(() => knobs.setDrowsy('yes'), /drowsy/);
    assert.throws(() => knobs.setSlowdown(0.5), /slowdown/);
    assert.throws(() => knobs.setVignette(-1), /vignette/);
    assert.equal(settings().share, 3);
  });
});
<<<<<<< HEAD:src/gpu/shared/temporal/settings.test.ts

describe('installConsole', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'cube');
  });

  it('puts the knobs on the page until disposed', () => {
    const { console: knobs } = drowsiness(1);
    const installed = installConsole(knobs, 'cube');
    assert.equal(Reflect.get(globalThis, 'cube'), knobs);
    installed.dispose();
    assert.equal(Reflect.has(globalThis, 'cube'), false);
  });
});
=======
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-settings.test.ts
