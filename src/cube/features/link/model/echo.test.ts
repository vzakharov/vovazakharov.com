import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import {
  FRAME_CHARACTERS,
  type Presence,
  type Talked,
  type Talking,
} from '@/cube/shared/backend-protocol';

import { withEcho } from './echo';
import { stoodUp } from './fake-world';

const HERE = { room: '8/1/1', u: 0.5, v: 0.5, eyeAbove: 0.3, scale: 1, yaw: 0 };

/** What a page writes of some speech `at` a frame of its press. */
const spoken = (at: number): Talking => ({
  talk: 'signs',
  signs: [{ sign: 3, at, high: 0, loud: 2 }],
  sound: { at, mouth: 'A'.repeat(FRAME_CHARACTERS) },
});
const hush = (at: number): Talking => ({ talk: 'hush', at });

let clock = 0;

/** Lets `ms` go by, on the page's clock and its timers alike. */
function pass(ms: number): void {
  for (let i = 0; i < ms; i += 1) {
    clock += 1;
    mock.timers.tick(1);
  }
}

/** A page with an echo in its world, and what it is told of it. */
function echoed() {
  const { world: plain, server } = stoodUp(null);
  server().open();
  const world = withEcho(plain);
  const seen: Presence[] = [];
  const heard: Array<{ said: Talked; at: number }> = [];
  world.onPresence((presence) => {
    seen.push(presence);
  });
  world.onTalked((said) => {
    heard.push({ said, at: clock });
  });
  /** Holds the key for 100 ms. */
  const press = (from = 0): Talking[] => {
    const all = [spoken(from), spoken(from + 5), hush(from + 10)];
    world.talk(spoken(from));
    pass(50);
    world.talk(spoken(from + 5));
    pass(50);
    world.talk(hush(from + 10));
    return all;
  };
  return { world, server, seen, heard, press };
}

describe('the echo', () => {
  beforeEach(() => {
    clock = 0;
    mock.timers.enable({ apis: ['setTimeout'] });
    mock.method(performance, 'now', () => clock);
  });
  afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
  });

  it('says back what was said, sound and all, at its own pace and a while after', () => {
    const { world, heard, press } = echoed();
    world.echo.stand(HERE);
    const said = press();
    const end = clock;
    assert.equal(heard.length, 0);
    pass(2000);
    assert.deepEqual(
      heard.map(({ said: { id, ...rest } }) => rest),
      said,
    );
    const [first, second, last] = heard.map(({ at }) => at);
    assert.ok((first ?? 0) - end >= 500);
    assert.deepEqual(
      [(second ?? 0) - (first ?? 0), (last ?? 0) - (first ?? 0)],
      [50, 100],
    );
  });

  it('ends one answer before it begins the next', () => {
    const { world, heard, press } = echoed();
    world.echo.stand(HERE);
    press();
    press();
    pass(5000);
    assert.deepEqual(
      heard.map(({ said }) => said.talk),
      ['signs', 'signs', 'hush', 'signs', 'signs', 'hush'],
    );
    assert.ok((heard[3]?.at ?? 0) - (heard[2]?.at ?? 0) >= 500);
  });

  it('says nothing back of a press that had no end', () => {
    const { world, heard, press } = echoed();
    world.echo.stand(HERE);
    world.talk(spoken(0));
    press();
    pass(2000);
    assert.equal(heard.length, 3);
  });

  it('is told of again as the page watches other rooms, and as gone once it leaves', () => {
    const { world, seen, heard, press } = echoed();
    const badge = world.echo.stand(HERE);
    world.move({ pose: HERE });
    world.move({ pose: HERE, watch: [HERE.room] });
    press();
    pass(850);
    world.echo.goAway();
    pass(2000);
    assert.deepEqual(
      seen.map(({ pose }) => pose),
      [HERE, HERE, null],
    );
    assert.ok(seen.every((one) => one.badge === badge));
    assert.equal(heard.length, 2);
    world.move({ pose: HERE, watch: [HERE.room] });
    press();
    pass(2000);
    assert.equal(seen.length, 3);
    assert.equal(heard.length, 2);
  });

  it('hears the player, and the server hears nothing of it', () => {
    const { world, server, seen, press } = echoed();
    const told: boolean[] = [];
    world.onChange(() => {
      told.push(world.hasHearers());
    });
    world.echo.stand(HERE);
    const id = seen[0]?.id ?? '';
    const count = server().said.length;
    press();
    world.hear(['you', id]);
    world.echo.goAway();
    assert.deepEqual(told, [true, false]);
    assert.deepEqual(server().said.slice(count), [
      { talk: 'signs', signs: [{ sign: 3, at: 0, high: 0, loud: 2 }] },
      { talk: 'signs', signs: [{ sign: 3, at: 5, high: 0, loud: 2 }] },
      hush(10),
      { hears: ['you'] },
    ]);
  });
});
