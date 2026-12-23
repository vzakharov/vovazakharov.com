import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setTimeout as pause } from 'node:timers/promises';

import { pathHash } from '@/dice/shared/roll';

import type { Rendering } from '@/cube/shared/lib/rendering';
import { planted, settingOf, traits } from '@/cube/entities/world';
import { phoneIn } from '@/cube/features/happenings';
import { arrivedOn, plantedWalls, standingAt } from '@/cube/features/player';
import { callFor } from '@/cube/features/voice';

import { telephone } from './telephone';

const rolled = traits(planted.seed);
const ROOM = { n: 1, x: 0n, y: 0n };
const SETTING = settingOf(plantedWalls, rolled, ROOM, null);

/** The second a phone starts ringing in `ROOM`, and where it stands. */
function called() {
  for (let now = 1_800_000_000; ; now += 1) {
    const ringing = phoneIn(SETTING, ROOM.n, now);
    if (ringing?.ring.endsWith('/0') === true) return { ...ringing, now };
  }
}

const { phone, now: FROM } = called();
const PHONE = { at: 'phone' } as const;

/** The instant `after` seconds into the ringing, in milliseconds. */
const at = (after: number) => (FROM + after) * 1000;

const nothing = (): void => {
  // Not heard of here.
};

/** The seed of a call that says the name of whoever answers. */
const NAMING =
  Array.from({ length: 100 }, (_, seed) => seed).find((seed) =>
    callFor(ROOM.n, seed, 'mey-buzbof').lines.some(({ text }) =>
      text.includes('mey-buzbof'),
    ),
  ) ?? 0;

type InstalledOptions = {
  name?: string | null;
  word?: (path: string) => number;
};

/** A telephone a body beside the phone may answer, and what is heard of it. */
function installed({
  name = null,
  word = pathHash(planted.seed),
}: InstalledOptions = {}) {
  const heard: string[] = [];
  const calls: Rendering[] = [];
  const line = telephone({
    scape: {
      hush: nothing,
      follow: () => ({
        place: nothing,
        play: (_, call) => {
          calls.push(call);
          return nothing;
        },
        letGo: () => {
          heard.push('cut');
        },
      }),
    },
    clack: () => {
      heard.push('clack');
    },
    unring: () => {
      heard.push('unring');
    },
    settingAt: () => SETTING,
    word,
    nameOf: () => name,
    rate: 8000,
  });
  const player = standingAt({
    ...arrivedOn(ROOM.n),
    u: phone[0] - 0.1,
    v: phone[2],
  });
  /** Follows the walk at `after` seconds until the call is on the line. */
  const connected = async (after: number): Promise<Rendering> => {
    line.follow(player.pose, at(after));
    const call = calls.shift();
    if (call !== undefined) return call;
    await pause(5);
    return connected(after);
  };
  /** Answers at `after` seconds, for the call it brings. */
  const answer = async (after: number): Promise<Rendering> => {
    assert.ok(line.press(player, PHONE, at(after)));
    return connected(after);
  };
  return { line, player, answer, heard };
}

describe('telephone', () => {
  it('leaves a press for something else to whoever it is for', () => {
    const { line, player } = installed();
    assert.equal(line.press(player, { at: 'pill' }, at(0.5)), false);
    assert.equal(line.press(player, PHONE, at(25)), false);
    assert.equal(line.offHook(), null);
  });

  it('stops the ring as it answers, and hangs up at any press', async () => {
    const { line, player, answer, heard } = installed();
    await answer(0.5);
    assert.deepEqual(line.offHook(), ROOM);
    assert.equal(line.way(null), 'hang-up');
    assert.ok(line.press(player, { at: 'pill' }, at(2)));
    assert.equal(line.offHook(), null);
    assert.deepEqual(heard, ['unring', 'clack', 'cut', 'clack']);
  });

  it('has one call on a ring for whoever answers it, and another on the next', async () => {
    const [mine, theirs, next] = await Promise.all(
      [0.5, 2, 3.5].map(async (after) => installed().answer(after)),
    );
    assert.deepEqual(mine?.samples, theirs?.samples);
    assert.notDeepEqual(mine?.samples, next?.samples);
  });

  it('says the name of whoever answers, in as long a call', async () => {
    const [mine, theirs, nobodys] = await Promise.all(
      ['mey-buzbof', 'xix-gahvun', null].map(async (name) =>
        installed({ name, word: () => NAMING }).answer(0.5),
      ),
    );
    assert.equal(mine?.samples.length, theirs?.samples.length);
    assert.equal(mine?.samples.length, nobodys?.samples.length);
    assert.notDeepEqual(mine?.samples, theirs?.samples);
    assert.notDeepEqual(mine?.samples, nobodys?.samples);
  });

  it('hangs up once the call is over, and no sooner', async () => {
    const { line, player, answer } = installed();
    const call = await answer(0.5);
    const lasts = call.samples.length / call.rate;
    line.follow(player.pose, at(0.5 + lasts));
    assert.notEqual(line.offHook(), null);
    line.follow(player.pose, at(0.5 + lasts + 3));
    assert.equal(line.offHook(), null);
  });

  it('hangs up where the cord ends, and in another room', async () => {
    const { pose } = installed().player;
    const far = { ...pose, u: phone[0] + (phone[0] > 0.5 ? -0.61 : 0.61) };
    const away = { ...pose, x: 1n };
    await Promise.all(
      [far, away].map(async (gone) => {
        const { line, answer } = installed();
        await answer(0.5);
        line.follow(gone, at(1));
        assert.equal(line.offHook(), null);
      }),
    );
  });
});
