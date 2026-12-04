import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { installConsole } from './cube-console';

const cube = (): unknown => Reflect.get(globalThis, 'cube');
const build = () => 'abc';
const save = () => 'saved';
const fresh = () => 'fresh';

describe('installConsole', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'cube');
  });

  it('puts the knobs on the page until disposed', () => {
    const installed = installConsole({ build });
    assert.deepEqual(cube(), { build });
    installed.dispose();
    assert.equal(Reflect.has(globalThis, 'cube'), false);
  });

  it("keeps each installer's knobs side by side, and takes away only its own", () => {
    const first = installConsole({ build });
    const second = installConsole({ save });
    assert.deepEqual(cube(), { build, save });
    first.dispose();
    assert.deepEqual(cube(), { save });
    second.dispose();
    assert.equal(Reflect.has(globalThis, 'cube'), false);
  });

  it('leaves a knob another installer has since replaced', () => {
    const first = installConsole({ build });
    installConsole({ build: fresh });
    first.dispose();
    assert.deepEqual(cube(), { build: fresh });
  });
});
