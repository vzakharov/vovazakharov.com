import assert from 'node:assert/strict';
import { afterEach, beforeEach, it, mock } from 'node:test';

import { tapOrHold } from './hold';

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
});

afterEach(() => {
  mock.timers.reset();
});

/** What comes of a press that lasts each of `lasting` milliseconds. */
function pressed(...lasting: number[]): string[] {
  const told: string[] = [];
  const tells = (what: string) => (): void => {
    told.push(what);
  };
  const { onDown, onUp } = tapOrHold(tells('tap'), tells('hold'));
  for (const ms of lasting) {
    onDown();
    mock.timers.tick(ms);
    told.push('up');
    onUp();
  }
  return told;
}

it('tells a tap as the key comes up, and a hold while it is down', () => {
  assert.deepEqual(pressed(100), ['up', 'tap']);
  assert.deepEqual(pressed(2000), ['hold', 'up']);
  assert.deepEqual(pressed(700, 50), ['hold', 'up', 'up', 'tap']);
});
