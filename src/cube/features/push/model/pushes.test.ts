import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  type Asked,
  base64url,
  base64urlBytes,
  type Denial,
} from '@/cube/shared/backend-protocol';

import { isOfferable, keepOn, turnOff, turnOn } from './pushes';

const KEY = base64url(new Uint8Array(65).fill(4));
const NEW_KEY = base64url(new Uint8Array(65).fill(5));

/** A browser that can be pushed to, and what its player and its maker's push service have it say. */
const browser = {
  permission: 'default' as NotificationPermission,
  /** What the player answers the browser's own question. */
  answer: 'granted' as NotificationPermission,
  hasService: true,
  /** The key each subscription so far was made for, and whether it still stands. */
  made: [] as Array<{ key: string; stands: boolean }>,
  worker: null as string | null,
};
const fresh = structuredClone(browser);
/** What a browser or the world is asked for comes later than at once. */
const soon = Promise.resolve();

const subscriptionOf = (at: number) => {
  const own = browser.made[at];
  if (own === undefined) throw new Error('No such subscription');
  return {
    endpoint: `https://push.test/${at}`,
    options: { applicationServerKey: base64urlBytes(own.key).buffer },
    unsubscribe: async () => {
      await soon;
      own.stands = false;
      return true;
    },
  };
};
const standing = () => {
  const at = browser.made.findIndex(({ stands }) => stands);
  return at === -1 ? null : subscriptionOf(at);
};
type SubscribeParams = {
  applicationServerKey: Uint8Array;
  userVisibleOnly: boolean;
};

const registration = {
  pushManager: {
    getSubscription: async () => {
      await soon;
      return standing();
    },
    subscribe: async ({
      applicationServerKey,
      userVisibleOnly,
    }: SubscribeParams) => {
      await soon;
      assert.ok(userVisibleOnly);
      assert.equal(standing(), null);
      if (!browser.hasService) throw new Error('push service not available');
      browser.made.push({ key: base64url(applicationServerKey), stands: true });
      return standing();
    },
  },
};
type RegisterParams = { scope: string };

const serviceWorker = {
  ready: Promise.resolve(registration),
  register: async (script: string, { scope }: RegisterParams) => {
    await soon;
    assert.equal(scope, '/cube');
    browser.worker = script;
    return registration;
  },
  getRegistration: async () => {
    await soon;
    return browser.worker === null ? undefined : registration;
  },
};
const reported: unknown[] = [];

/** Gives the page these of a browser. */
function have(given: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(given))
    Object.defineProperty(globalThis, name, { value, configurable: true });
}
have({
  navigator: { serviceWorker },
  PushManager: Object,
  Notification: {
    get permission() {
      return browser.permission;
    },
    requestPermission: async () => {
      await soon;
      browser.permission = browser.answer;
      return browser.answer;
    },
  },
  reportError: (error: unknown) => reported.push(error),
});

/** A world that answers `says`, or is out of reach for an error, and what it was asked. */
function worldSaying(says: Denial | Error | null) {
  const asked: Asked[] = [];
  const ask = async (command: Asked): Promise<Denial | null> => {
    asked.push(command);
    await soon;
    if (says instanceof Error) throw says;
    return says;
  };
  return { asked, ask };
}

const notifying = (at: number, isWanted: boolean) => ({
  do: 'notify',
  endpoint: `https://push.test/${at}`,
  isWanted,
});

afterEach(() => {
  Object.assign(browser, structuredClone(fresh));
  reported.length = 0;
});

describe('turning pushes on', () => {
  it('subscribes by the world’s key, and tells the world where', async () => {
    const { asked, ask } = worldSaying(null);
    assert.equal(await isOfferable(), true);
    assert.equal(await turnOn(KEY, ask), null);
    assert.deepEqual(browser.made, [{ key: KEY, stands: true }]);
    assert.deepEqual(asked, [notifying(0, true)]);
    assert.match(browser.worker ?? '', /^\/cube-push\.js\?world=http/);
    assert.equal(await isOfferable(), false);
  });

  it('does nothing its player would not allow, and offers it no more once they never will', async () => {
    const { asked, ask } = worldSaying(null);
    browser.answer = 'denied';
    assert.equal(await turnOn(KEY, ask), 'blocked');
    assert.deepEqual([browser.made, asked], [[], []]);
    assert.equal(await isOfferable(), false);
  });

  it('says so where the browser has no push service behind it', async () => {
    const { asked, ask } = worldSaying(null);
    browser.hasService = false;
    assert.equal(await turnOn(KEY, ask), 'no-push-service');
    assert.equal(reported.length, 1);
    assert.deepEqual(asked, []);
  });

  for (const [says, why] of [
    ['no-push-service', 'no-push-service'],
    [new Error('out of reach'), 'away'],
  ] as const)
    it(`leaves no subscription the world has not taken: ${why}`, async () => {
      assert.equal(await turnOn(KEY, worldSaying(says).ask), why);
      assert.equal(standing(), null);
      assert.equal(await isOfferable(), true);
    });
});

describe('keeping pushes on', () => {
  it('asks nothing of a browser that has none', async () => {
    const { asked, ask } = worldSaying(null);
    await keepOn(KEY, ask);
    assert.deepEqual([asked, browser.worker], [[], null]);
  });

  it('tells the world again, of a new subscription only for a new key', async () => {
    await turnOn(KEY, worldSaying(null).ask);
    const { asked, ask } = worldSaying(null);
    await keepOn(KEY, ask);
    await keepOn(NEW_KEY, ask);
    assert.deepEqual(asked, [notifying(0, true), notifying(1, true)]);
    assert.deepEqual(browser.made, [
      { key: KEY, stands: false },
      { key: NEW_KEY, stands: true },
    ]);
  });

  it('keeps the subscription while the world is out of reach', async () => {
    await turnOn(KEY, worldSaying(null).ask);
    await assert.rejects(keepOn(KEY, worldSaying(new Error('out')).ask));
    assert.notEqual(standing(), null);
  });
});

describe('turning pushes off', () => {
  for (const [says, failures] of [
    [null, 0],
    [new Error('out of reach'), 1],
  ] as const)
    it(`tells the world and gives the subscription up, ${failures} failing`, async () => {
      await turnOn(KEY, worldSaying(null).ask);
      const { asked, ask } = worldSaying(says);
      await turnOff(ask);
      assert.deepEqual(asked, [notifying(0, false)]);
      assert.equal(standing(), null);
      assert.equal(reported.length, failures);
    });

  it('needs no word to the world from a player it has forgotten', async () => {
    await turnOn(KEY, worldSaying(null).ask);
    await turnOff();
    assert.equal(standing(), null);
  });
});

it('touches nothing in a browser that takes no pushes', async () => {
  const { asked, ask } = worldSaying(null);
  have({ navigator: {} });
  assert.equal(await isOfferable(), false);
  await keepOn(KEY, ask);
  await turnOff(ask);
  assert.deepEqual(asked, []);
  have({ navigator: { serviceWorker } });
});
