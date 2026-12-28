import assert from 'node:assert/strict';
import { it } from 'node:test';

import { guestCommands } from './commands';

const idle = { scrub: 0, fast: false, toggled: false } as const;

it('sends an explicit world for three packets and omits it when idle', () => {
  const guest = guestCommands();
  assert.equal(guest.read(idle).world, undefined);
  guest.choose('99');
  assert.equal(guest.read(idle).world, '99');
  guest.choose('0');
  for (let i = 0; i < 3; i++) assert.equal(guest.read(idle).world, '0');
  assert.equal(guest.read(idle).world, undefined);
});

it('repeats a toggle count independent of held keys and resets on rejoin', () => {
  const guest = guestCommands();
  const press = { ...idle, toggled: true };
  assert.equal(guest.read(idle).clock.toggle, 0);
  assert.equal(guest.read(press).clock.toggle, 1);
  assert.deepEqual(guest.read({ ...idle, scrub: -1, fast: true }).clock, {
    scrub: -1,
    fast: true,
    toggle: 1,
  });
  assert.equal(guest.read(press).clock.toggle, 2);
  guest.choose('42');
  const fresh = guestCommands().read(idle);
  assert.equal(fresh.clock.toggle, 0);
  assert.equal(fresh.world, undefined);
});
