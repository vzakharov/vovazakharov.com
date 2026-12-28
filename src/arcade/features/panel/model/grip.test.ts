import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/entities/game';

import { gripOf } from './grip';

describe('a grip', () => {
  it('is of all that is held at once, for as long as it is', () => {
    const grip = gripOf<string>();
    grip.take('ArrowLeft', PAD.left);
    grip.take('Space', PAD.button);
    assert.equal(grip.look(), PAD.left | PAD.button);
    assert.equal(grip.look(), PAD.left | PAD.button);
    grip.letGo('Space');
    assert.equal(grip.look(), PAD.left);
  });

  it('shows a tap that nobody looked at in time, once', () => {
    const grip = gripOf<string>();
    grip.take('Space', PAD.button);
    grip.letGo('Space');
    assert.equal(grip.look(), PAD.button);
    assert.equal(grip.look(), 0);
  });

  it('shows no more of a press once it has been seen', () => {
    const grip = gripOf<string>();
    grip.take('Space', PAD.button);
    grip.look();
    // A key held down says so again and again.
    grip.take('Space', PAD.button);
    grip.letGo('Space');
    assert.equal(grip.look(), 0);
  });

  it('shows the last way a stick was flicked', () => {
    const grip = gripOf<number>();
    grip.take(1, 0);
    grip.take(1, PAD.left);
    grip.take(1, PAD.right);
    grip.letGo(1);
    assert.equal(grip.look(), PAD.right);
  });

  it('is of nothing once all is dropped', () => {
    const grip = gripOf<number>();
    grip.take(1, PAD.button);
    grip.letGo(1);
    grip.take(2, PAD.up);
    grip.dropAll();
    assert.equal(grip.look(), 0);
  });
});
