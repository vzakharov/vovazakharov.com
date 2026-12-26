import assert from 'node:assert/strict';
import { it } from 'node:test';

import { ARCADE_KEY, MACHINE, roomOfMachine } from './seat';

it('knows a machine by its room, and those of the arcade by one key of no room', () => {
  assert.equal(roomOfMachine(MACHINE.parse('10/3/4/12')), '10/3/4');
  assert.equal(roomOfMachine(MACHINE.parse(ARCADE_KEY)), null);
});

it('takes no other key for a machine’s', () => {
  const others = [
    '',
    '/0',
    '10/3/4/',
    '10/3/4/x',
    'arcade/0',
    'arcade/0/0/0',
    'arcade ',
    'Arcade',
    'nowhere',
  ];
  for (const key of others) {
    assert.ok(!MACHINE.safeParse(key).success, key);
  }
});
