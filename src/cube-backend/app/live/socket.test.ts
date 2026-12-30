import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { logger } from '@/backend/shared/log';
import { recorder } from '@/backend/shared/log/index.test-only';

import { PRESENCE_SOCKET, SOCKET_LIMITS } from '@/cube/shared/backend-protocol';

import { admit } from './socket';

const { most, within } = SOCKET_LIMITS.messages;

const nothing = (): void => undefined;

/** Somebody let into a world on a clock that stands still, who may `say` something so many times. */
function admitted(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const heard: Array<(event: { data: unknown }) => void> = [];
  let isOpen = true;
  const socket = {
    readyState: WebSocket.OPEN,
    send: nothing,
    close: () => {
      isOpen = false;
    },
    addEventListener: (
      type: string,
      hear: (event: { data: unknown }) => void,
    ) => {
      if (type === 'message') heard.push(hear);
    },
  };
  const world = {
    join: () => ({ hear: async () => setImmediate(), close: nothing }),
  };
  admit(socket, world, logger(recorder().sink, {}));
  return {
    isOpen: () => isOpen,
    say: (times: number, data: string = PRESENCE_SOCKET.ping): void => {
      for (let nth = 0; nth < times; nth += 1)
        for (const hear of heard) hear({ data });
    },
  };
}

describe('admit', () => {
  it('takes as many messages at once as it takes in all that time, and not one more', (t) => {
    const { say, isOpen } = admitted(t);
    say(most);
    assert.ok(isOpen());
    t.mock.timers.tick(within - 1);
    say(1);
    assert.ok(!isOpen());
  });

  it('takes as many again once that time is over', (t) => {
    const { say, isOpen } = admitted(t);
    say(most);
    t.mock.timers.tick(within);
    say(most);
    assert.ok(isOpen());
  });

  it('closes on a message too long, and on silence', (t) => {
    const { say, isOpen } = admitted(t);
    say(1, 'x'.repeat(SOCKET_LIMITS.characters + 1));
    assert.ok(!isOpen());
    t.mock.timers.reset();
    const quiet = admitted(t);
    t.mock.timers.tick(SOCKET_LIMITS.silence - 1);
    assert.ok(quiet.isOpen());
    t.mock.timers.tick(1);
    assert.ok(!quiet.isOpen());
  });
});
