import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { installGlobal } from './install-global';

const cube = (): unknown => Reflect.get(globalThis, 'cube');
const build = () => 'abc';
const save = () => 'saved';
const fresh = () => 'fresh';

describe('installGlobal', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'cube');
  });

  it('puts the knobs on the page until disposed', () => {
    const installed = installGlobal('cube', { build });
    assert.deepEqual(cube(), { build });
    installed.dispose();
    assert.equal(Reflect.has(globalThis, 'cube'), false);
  });

  it("keeps each installer's knobs side by side, and takes away only its own", () => {
    const first = installGlobal('cube', { build });
    const second = installGlobal('cube', { save });
    assert.deepEqual(cube(), { build, save });
    first.dispose();
    assert.deepEqual(cube(), { save });
    second.dispose();
    assert.equal(Reflect.has(globalThis, 'cube'), false);
  });

  it('leaves a knob another installer has since replaced', () => {
    const first = installGlobal('cube', { build });
    installGlobal('cube', { build: fresh });
    first.dispose();
    assert.deepEqual(cube(), { build: fresh });
  });

  it('keeps a getter live', () => {
    let share = 1;
    const installed = installGlobal('cube', {
      get share() {
        return share;
      },
    });
    share = 4;
    const installedOn = cube();
    assert.ok(typeof installedOn === 'object' && installedOn !== null);
    assert.equal(Reflect.get(installedOn, 'share'), 4);
    installed.dispose();
    assert.equal(Reflect.has(globalThis, 'cube'), false);
  });
});
