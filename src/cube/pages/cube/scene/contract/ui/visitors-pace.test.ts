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
  seconds: number;
  /** Whether a play is told of all the while, pressed at every frame. */
  isPlaying?: boolean;
};

/** All a page says over its socket while its body is moved by `input`, and when, in milliseconds from the start. */
function saidOver({ input, seconds, isPlaying = false }: Going) {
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
    others.move(player);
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

  // Nobody runs while they play, so no page says as much.
  it('is no more a second than the server takes, a run and a play together', () => {
    const { said, saidAt } = saidOver({
      input: { ...STILL, walk: 1, running: true },
      seconds: 20,
      isPlaying: true,
    });
    for (const kind of ['step', 'watch', 'seat']) {
      assert.ok(
        said.some((message) => kind in message),
        kind,
      );
    }
    const busiest = Math.max(
      ...saidAt.map(
        (from) => saidAt.filter((at) => at >= from && at < from + 1000).length,
      ),
    );
    assert.ok(busiest <= SOCKET_LIMITS.messages, `${String(busiest)} a second`);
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
