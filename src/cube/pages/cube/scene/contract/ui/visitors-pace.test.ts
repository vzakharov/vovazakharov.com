import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { SOCKET_LIMITS } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Walls } from '@/cube/entities/world';
import { stoodUp } from '@/cube/features/link/index.test-only';
import {
  type Input,
  play as playFrame,
  standingAt,
  STILL,
} from '@/cube/features/player';
import { wireTo } from '@/cube/widgets/arcade-link';
import {
  clockHeld,
  playSaid,
  SAT_AT,
} from '@/cube/widgets/arcade-link/index.test-only';

import { visitors } from './visitors';

const FRAME_MS = 1000 / 120;

const allOpen: Walls = { isOpenEast: () => true, isOpenSouth: () => true };

const START = {
  n: 10,
  x: 3n,
  y: 4n,
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
  elevation: 0,
};

const nothing = (): void => undefined;

type Going = {
  input: Input;
  /** Whether a play is told of all the while, pressed at every frame. */
  isPlaying?: boolean;
};

/** All a page says over its socket while its body is moved by `input`, and when, in milliseconds from the start. */
function saidOver({
  input,
  seconds,
  isPlaying = false,
}: Going & { seconds: number }) {
  const pass = clockHeld();
  const { world, server } = stoodUp(null);
  const { sent, said } = server();
  server().open();
  const others = visitors(world, nothing);
  const wire = wireTo(world);
  const { play, goOn } = playSaid();
  if (isPlaying) wire.take(SAT_AT, nothing);
  let player = standingAt(START);
  const saidAt = sent.map(() => 0);
  for (let now = 0; now < 1000 * seconds; now += FRAME_MS) {
    pass(FRAME_MS);
    player = playFrame(player, input, FRAME_MS / 1000, allOpen, null);
    others.move(player, null);
    goOn(1, 32);
    wire.tell(play);
    while (saidAt.length < sent.length) saidAt.push(now);
  }
  return { said, saidAt };
}

describe('what a page says over its socket', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  const { most, within } = SOCKET_LIMITS.messages;

  /** The most of what was said at `saidAt` that comes within what the server counts by, a network having held back all that was said in its first `stall` milliseconds. */
  const busiest = (saidAt: readonly number[], stall: number): number => {
    const cameAt = saidAt.map((at) => Math.max(at, stall));
    return Math.max(
      ...cameAt.map(
        (from) =>
          cameAt.filter((at) => at >= from && at < from + within).length,
      ),
    );
  };

  const goings: Record<string, Going & { kinds: string[] }> = {
    walks: { input: { ...STILL, walk: 1 }, kinds: ['step', 'watch'] },
    runs: {
      input: { ...STILL, walk: 1, running: true },
      kinds: ['step', 'watch'],
    },
    plays: { input: STILL, isPlaying: true, kinds: ['seat'] },
  };
  for (const [does, { kinds, ...going }] of Object.entries(goings)) {
    it(`is no more than the server takes of whoever ${does}, a stalled network having held it back`, () => {
      const { said, saidAt } = saidOver({ ...going, seconds: 40 });
      for (const kind of kinds) {
        assert.ok(
          said.some((message) => kind in message),
          kind,
        );
      }
      // The page gives a connection up not long after the last of these.
      for (let stall = 0; stall <= 18_000; stall += 500) {
        const came = busiest(saidAt, stall);
        assert.ok(came <= most, `${String(came)} after ${String(stall)} ms`);
      }
    });
  }

  // Nobody runs while they play, so no page says as much.
  it('is no more than the server takes of a run and a play together', () => {
    const { saidAt } = saidOver({
      input: { ...STILL, walk: 1, running: true },
      seconds: 20,
      isPlaying: true,
    });
    assert.ok(busiest(saidAt, 0) <= most);
  });

  it('asks about the rooms in sight of a rider once, and not at every room their train goes through', () => {
    const pass = clockHeld();
    const { world, server } = stoodUp(null);
    const { sent, said } = server();
    server().open();
    const others = visitors(world, nothing);
    const aboard = {
      line: 7,
      train: 0,
      carriage: 1,
      ahead: 0.5,
      right: 0.1,
      turned: 0,
    } as const;
    const saidAt = sent.map(() => 0);
    for (let now = 0; now < 40_000; now += FRAME_MS) {
      pass(FRAME_MS);
      // As fast as any train goes, in rooms a second.
      const x = (4 * now) / 1000;
      const pose = {
        ...START,
        n: 20,
        x: BigInt(Math.floor(x)),
        u: x % 1,
      };
      others.move(standingAt(pose), aboard);
      while (saidAt.length < sent.length) saidAt.push(now);
    }
    assert.ok(busiest(saidAt, 0) <= most);
    assert.ok(saidAt.length > 100, 'every room is told of');
    assert.equal(said.filter((message) => 'watch' in message).length, 1);
  });

  it('comes before the server gives up on whoever stands still', () => {
    const seconds = 60;
    const { saidAt } = saidOver({ input: STILL, seconds });
    const longest = Math.max(
      ...[...saidAt, 1000 * seconds].map((at, i) => at - (saidAt[i - 1] ?? 0)),
    );
    assert.ok(longest < SOCKET_LIMITS.silence, `${String(longest)} ms`);
  });
});
