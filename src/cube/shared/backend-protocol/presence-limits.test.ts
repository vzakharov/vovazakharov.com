import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { z } from 'zod';

import { JOTTED_ON, MOST_JOTTED } from './drawing';
import { FILMING, MOST_ROOMS, MOVEMENT, SOCKET_LIMITS } from './presence';
import { LONGEST_PLAY, MOST_AT_ONCE, SEATING } from './seat';
import { COMMAND } from './world';

/** The longest room key there is. */
const ROOM = `66/${String(2n ** 65n - 1n)}/${String(2n ** 65n - 1n)}`;

const rooms = (length: number) => Array.from({ length }, () => ROOM);

/** A fraction with as many digits as JSON writes of one. */
const FRACTION = 0.123_456_789_012_345_6;

const { strokes, points } = MOST_JOTTED;

/** The longest there is of each message that has no short bound, and what reads it. */
const LONGEST: Record<string, [z.ZodType, object]> = {
  movement: [
    MOVEMENT,
    {
      ask: Number.MAX_SAFE_INTEGER,
      pose: {
        room: ROOM,
        u: FRACTION,
        v: FRACTION,
        eyeAbove: FRACTION,
        scale: 0.5 + FRACTION,
        yaw: -3.141_592_653_589_793,
      },
      step: FRACTION,
      watch: rooms(MOST_ROOMS.seen),
      listen: rooms(MOST_ROOMS.heard),
      ashore: false,
      arrived: ROOM,
    },
  ],
  filming: [FILMING, { film: rooms(MOST_ROOMS.seen) }],
  press: [
    SEATING,
    {
      seat: 'press',
      presses: Array.from(
        { length: MOST_AT_ONCE },
        () => 64 * LONGEST_PLAY - 1,
      ),
      until: LONGEST_PLAY,
    },
  ],
  pin: [
    COMMAND,
    {
      do: 'pin',
      ask: Number.MAX_SAFE_INTEGER,
      room: ROOM,
      sheet: { room: ROOM, beat: Number.MAX_SAFE_INTEGER },
      strokes: Array.from({ length: strokes }, () => ({
        kind: 'ballpoint',
        ink: 0xff_ff_ff,
        points: Array.from({ length: points / strokes }, () => [
          JOTTED_ON.wide,
          JOTTED_ON.tall,
        ]).flat(),
      })),
    },
  ],
};

describe('the longest', () => {
  for (const [name, [schema, message]] of Object.entries(LONGEST)) {
    it(`${name} is one the socket takes`, () => {
      const { length } = JSON.stringify(schema.parse(message));
      assert.ok(length <= SOCKET_LIMITS.characters, String(length));
    });
  }
});
